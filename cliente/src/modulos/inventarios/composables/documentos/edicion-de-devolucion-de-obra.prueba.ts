import { describe, expect, it } from 'vitest';
import type { Documento } from '../../servicios/documentos.api';
import {
  datosDeDevolucionDeObra,
  devolucionDeObraNueva,
  erroresDeDevolucionDeObra,
  sePuedeDevolver,
} from './edicion-de-devolucion-de-obra';

const salida = {
  clase: 'salida_por_consumo',
  destino: 'obra_de_activo_fijo',
  estado: 'vigente',
  renglones: [
    {
      movimientoId: 'm1',
      articuloCodigo: 'A1',
      articuloNombre: 'Cemento',
      cantidad: '-10.0000',
      unidadBaseNombre: 'Saco',
    },
    {
      movimientoId: 'm2',
      articuloCodigo: 'A2',
      articuloNombre: 'Arena',
      cantidad: '-5.0000',
      unidadBaseNombre: 'Metro',
    },
  ],
} as unknown as Documento;

describe('devolución de obra (U-7)', () => {
  it('solo se devuelve una salida a obra vigente', () => {
    expect(sePuedeDevolver(salida)).toBe(true);
    expect(sePuedeDevolver({ ...salida, destino: 'gasto' })).toBe(false);
    expect(sePuedeDevolver({ ...salida, estado: 'anulado' })).toBe(false);
    expect(sePuedeDevolver({ ...salida, clase: 'entrada_manual' })).toBe(false);
  });

  it('parte con un renglón por cada uno de la salida, sin cantidad', () => {
    const edicion = devolucionDeObraNueva(salida, '2026-09-03');

    expect(edicion.renglones.map((r) => [r.movimientoDeSalidaId, r.salido, r.cantidad])).toEqual([
      ['m1', '10.0000', ''],
      ['m2', '5.0000', ''],
    ]);
    expect(erroresDeDevolucionDeObra(edicion)).toHaveProperty('renglones');
  });

  it('manda solo los renglones con cantidad y revisa cada una', () => {
    const edicion = devolucionDeObraNueva(salida, '2026-09-03');
    edicion.renglones[1]!.cantidad = '2';
    expect(erroresDeDevolucionDeObra(edicion)).toEqual({});
    expect(datosDeDevolucionDeObra(edicion)).toEqual({
      fecha: '2026-09-03',
      observaciones: null,
      renglones: [{ movimientoDeSalidaId: 'm2', cantidad: '2', unidadId: null }],
    });

    edicion.renglones[0]!.cantidad = '0';
    expect(Object.keys(erroresDeDevolucionDeObra(edicion))).toEqual(['renglones.0.cantidad']);
  });
});
