import { describe, expect, it } from 'vitest';
import { exigirQueAdmitaEntradas } from './lleva-existencia.js';
import type { RenglonDePlan } from './plan-de-documento.js';

const renglon = (cambios: Partial<RenglonDePlan> = {}): RenglonDePlan => ({
  articuloId: 'split',
  loteId: null,
  cantidad: 1n,
  cantidadEscrita: null,
  unidadEscritaId: null,
  costoTotal: 0n,
  ...cambios,
});

const articulos = new Map([['split', { codigo: 'SPLIT', llevaExistencia: false }]]);

describe('lo que no lleva existencia', () => {
  it.each(['saldo_inicial', 'entrada_manual', 'recepcion_de_compra', 'entrada_de_produccion'] as const)(
    'no admite %s',
    (clase) => {
      expect(() => exigirQueAdmitaEntradas(clase, [renglon()], articulos)).toThrow('no lleva existencia');
    },
  );

  it('no admite un sobrante, pero sí la corrección de una salida de más', () => {
    const sobrante = renglon({ sentido: 'entrada' });
    const correccion = renglon({ sentido: 'entrada', movimientoDeOrigenId: 'salida' });

    expect(() => exigirQueAdmitaEntradas('ajuste', [sobrante], articulos)).toThrow('SPLIT');
    expect(() => exigirQueAdmitaEntradas('ajuste', [correccion], articulos)).not.toThrow();
  });

  it.each(['salida_por_consumo', 'devolucion_de_venta', 'entrada_de_traslado', 'devolucion_de_obra'] as const)(
    'deja pasar %s',
    (clase) => {
      expect(() => exigirQueAdmitaEntradas(clase, [renglon()], articulos)).not.toThrow();
    },
  );
});
