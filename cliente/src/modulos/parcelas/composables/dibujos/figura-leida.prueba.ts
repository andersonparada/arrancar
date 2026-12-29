import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { FiguraLeida } from '../../servicios/dibujos.api';
import { ajustesDeSuperficie } from '../superficie/unidades-de-superficie';
import { compararConElPlano, dibujoDeArchivo, problemaDelArchivo, terrenosDe, textoDeDistancia } from './figura-leida';

const ajustes = ajustesDeSuperficie((clave, predeterminado) =>
  clave === 'parcelas.unidades.unidad_para_mostrar' ? ('m2' as typeof predeterminado) : predeterminado,
);
const figura = (nombre: string | null) => ({ nombre }) as FiguraLeida;

describe('terreno leído', () => {
  // Los formatos toman la configuración de la sesión.
  beforeEach(() => setActivePinia(createPinia()));

  it('avisa del KMZ, de otro formato y del archivo de más de 1 MB antes de subirlo', () => {
    expect(problemaDelArchivo({ name: 'a.KML', size: 10 })).toBeNull();
    expect(problemaDelArchivo({ name: 'a.kmz', size: 10 })).toMatch(/Google Earth/);
    expect(problemaDelArchivo({ name: 'a.dxf', size: 10 })).toMatch(/\.kml/);
    expect(problemaDelArchivo({ name: 'a.kml', size: 2 * 1024 * 1024 })).toMatch(/1 MB/);
  });

  it('ordena los terrenos por nombre y numera los que no traen', () => {
    const terrenos = terrenosDe([figura('Vega 10'), figura(null), figura('Vega 2')]);

    expect(terrenos.map(({ nombre }) => nombre)).toEqual(['Terreno 2', 'Vega 2', 'Vega 10']);
    expect(terrenos[0]!.indice).toBe(1);
  });

  it('compara con el plano en papel y pide revisar si difiere más de 1 %', () => {
    expect(compararConElPlano('10000.00', '', ajustes)).toBeNull();
    expect(compararConElPlano('10000.00', '10000', ajustes)).toEqual({
      texto: 'Coincide con el plano.',
      revisar: false,
    });
    expect(compararConElPlano('10050.00', '10000', ajustes)).toMatchObject({ revisar: false });
    expect(compararConElPlano('9000.00', '10000', ajustes)).toMatchObject({
      texto: expect.stringMatching(/menos que el plano/),
      revisar: true,
    });
    expect(compararConElPlano('9000.00', 'abc', ajustes)).toMatchObject({ revisar: true });
  });

  it('dice la distancia en metros o kilómetros', () => {
    expect(textoDeDistancia(350)).toContain('350');
    expect(textoDeDistancia(268_000)).toContain('268 km');
    expect(textoDeDistancia(null)).toMatch(/no tiene punto/);
  });

  it('manda el archivo sin esquinas ni precisiones', () => {
    const dibujo = dibujoDeArchivo(
      { claveDeIdempotencia: 'c', geometria: [], hechoEl: '2026-02-01', realizadoPor: '  ' },
      { nombreDeArchivo: 'a.kml', huellaDeArchivo: 'h' },
    );

    expect(dibujo).toMatchObject({
      metodo: 'archivo',
      formatoDeArchivo: 'kml',
      realizadoPor: null,
      esquinas: null,
    });
  });
});
