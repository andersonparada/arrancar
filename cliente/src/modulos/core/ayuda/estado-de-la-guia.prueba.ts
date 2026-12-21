import { describe, expect, it } from 'vitest';
import {
  claveDeLaGuia,
  conocerGrupos,
  ESTADO_INICIAL_DE_LA_GUIA,
  gruposNuevos,
  guardarEstadoDeLaGuia,
  leerEstadoDeLaGuia,
  mostrarTodosLosGrupos,
  ocultarGrupo,
  omitirPaso,
  reanudarPaso,
  type AlmacenDeLaGuia,
} from './estado-de-la-guia';

function almacenEnMemoria(inicial: Record<string, string> = {}): AlmacenDeLaGuia & { datos: Record<string, string> } {
  const datos = { ...inicial };
  return {
    datos,
    getItem: (clave) => datos[clave] ?? null,
    setItem: (clave, valor) => void (datos[clave] = valor),
  };
}

describe('estado de la guía', () => {
  it('la llave es por usuario y empresa; sin uno de los dos no se guarda', () => {
    expect(claveDeLaGuia('u1', 'e1')).toBe('arrancar.guia.u1.e1');
    expect(claveDeLaGuia(undefined, 'e1')).toBeNull();
    expect(claveDeLaGuia('u1', undefined)).toBeNull();
  });

  it('guarda y lee lo que la persona decidió', () => {
    const almacen = almacenEnMemoria();
    const estado = omitirPaso(ocultarGrupo(ESTADO_INICIAL_DE_LA_GUIA, 'a', ['a']), 'core.roles');
    guardarEstadoDeLaGuia('k', estado, almacen);
    expect(leerEstadoDeLaGuia('k', almacen)).toEqual({ ocultos: ['a'], omitidos: ['core.roles'], conocidos: ['a'] });
  });

  it('un valor dañado, ajeno o sin llave da el estado inicial', () => {
    expect(leerEstadoDeLaGuia('k', almacenEnMemoria({ k: '{no es json' }))).toEqual(ESTADO_INICIAL_DE_LA_GUIA);
    expect(leerEstadoDeLaGuia('k', almacenEnMemoria({ k: '"texto"' }))).toEqual(ESTADO_INICIAL_DE_LA_GUIA);
    expect(leerEstadoDeLaGuia(null, almacenEnMemoria())).toEqual(ESTADO_INICIAL_DE_LA_GUIA);
    expect(leerEstadoDeLaGuia('k', null)).toEqual(ESTADO_INICIAL_DE_LA_GUIA);
  });

  it('descarta lo que no son textos cortos y limita la cantidad', () => {
    const muchos = Array.from({ length: 500 }, (_, i) => `p${i}`);
    const crudo = JSON.stringify({ ocultos: [1, null, 'a', 'x'.repeat(101)], omitidos: muchos, conocidos: 'a' });
    const estado = leerEstadoDeLaGuia('k', almacenEnMemoria({ k: crudo }));
    expect(estado.ocultos).toEqual(['a']);
    expect(estado.omitidos).toHaveLength(200);
    expect(estado.conocidos).toEqual([]);
  });

  it('si el navegador niega el almacenamiento, no se rompe', () => {
    const negado: AlmacenDeLaGuia = {
      getItem: () => {
        throw new Error('negado');
      },
      setItem: () => {
        throw new Error('negado');
      },
    };
    expect(leerEstadoDeLaGuia('k', negado)).toEqual(ESTADO_INICIAL_DE_LA_GUIA);
    expect(() => guardarEstadoDeLaGuia('k', ESTADO_INICIAL_DE_LA_GUIA, negado)).not.toThrow();
  });

  it('omitir no esconde para siempre: se vuelve a mostrar', () => {
    const omitido = omitirPaso(omitirPaso(ESTADO_INICIAL_DE_LA_GUIA, 'p'), 'p');
    expect(omitido.omitidos).toEqual(['p']);
    expect(reanudarPaso(omitido, 'p').omitidos).toEqual([]);
  });

  it('«Guía de inicio» vuelve a mostrar los grupos ocultos', () => {
    const oculto = ocultarGrupo(ESTADO_INICIAL_DE_LA_GUIA, 'a', ['a']);
    expect(mostrarTodosLosGrupos(oculto).ocultos).toEqual([]);
  });

  it('avisa de un grupo nuevo solo si la persona ocultó la guía, y deja de avisar al verlo', () => {
    expect(gruposNuevos(ESTADO_INICIAL_DE_LA_GUIA, ['a', 'b'])).toEqual([]);
    const oculto = ocultarGrupo(ESTADO_INICIAL_DE_LA_GUIA, 'a', ['a']);
    expect(gruposNuevos(oculto, ['a'])).toEqual([]);
    expect(gruposNuevos(oculto, ['a', 'b'])).toEqual(['b']);
    expect(gruposNuevos(conocerGrupos(oculto, ['b']), ['a', 'b'])).toEqual([]);
  });
});
