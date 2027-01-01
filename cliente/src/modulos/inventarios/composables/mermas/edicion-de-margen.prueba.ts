import { describe, expect, it } from 'vitest';
import { datosDeMargen, erroresDeMargen, margenNuevo } from './edicion-de-margen';

const completo = () => {
  const edicion = margenNuevo(true);
  Object.assign(edicion, { respaldo: 'control', valeDesde: '2026-01-01', emisor: 'No viaja' });
  Object.assign(edicion.articulos[0]!, { articuloId: 'molida', porcentaje: ' 2 ' });
  return edicion;
};

describe('edición de un porcentaje de merma', () => {
  it('pide lo que falta del dictamen y de cada artículo', () => {
    expect(Object.keys(erroresDeMargen(margenNuevo()))).toEqual([
      'emisor',
      'tipoDeEmisor',
      'fechaDelDictamen',
      'archivo',
      'valeDesde',
      'articulos.0.articuloId',
      'articulos.0.porcentaje',
    ]);
    const edicion = completo();
    edicion.articulos[0]!.porcentaje = '101';
    expect(erroresDeMargen(edicion)).toHaveProperty(['articulos.0.porcentaje']);
  });

  it('el de control no manda datos de dictamen y sin fecha final va nula', () => {
    const edicion = completo();
    expect(erroresDeMargen(edicion)).toEqual({});
    expect(datosDeMargen(edicion, 'archivo')).toMatchObject({
      emisor: null,
      archivoId: null,
      valeHasta: null,
      articulos: [{ articuloId: 'molida', bodegaId: null, porcentaje: '2', conversion: null }],
    });
  });
});
