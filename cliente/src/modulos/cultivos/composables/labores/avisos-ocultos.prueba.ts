import { describe, expect, it } from 'vitest';
import { guardarMarcas, marcaDe, marcasOcultas, type Almacen } from './avisos-ocultos';

function almacen(): Almacen {
  const datos = new Map<string, string>();
  return {
    getItem: (llave) => datos.get(llave) ?? null,
    setItem: (llave, valor) => void datos.set(llave, valor),
  };
}

describe('los avisos que se pueden ocultar', () => {
  const division = { codigo: 'contrato_en_una_division', mensaje: 'x', contratoId: 'c1' };

  it('solo el del contrato en una división, por usuario, siembra y contrato', () => {
    expect(marcaDe(division, 'u', 's')).toBe('u:s:c1');
    expect(marcaDe({ codigo: 'renta_en_especie_sin_devengar', mensaje: 'x' }, 'u', 's')).toBeNull();
  });

  it('se recuerdan, y lo ilegible no rompe la pantalla', () => {
    const guardado = almacen();
    guardarMarcas(guardado, ['u:s:c1']);

    expect(marcasOcultas(guardado)).toEqual(['u:s:c1']);
    expect(marcasOcultas({ getItem: () => '{roto', setItem: () => undefined })).toEqual([]);
  });
});
