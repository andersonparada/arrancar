import { describe, expect, it } from 'vitest';
import { planDeAjusteDeCostoDeOrigen, type AjusteDeCostoDeOrigenEscrito } from './ajuste-de-costo-de-origen.js';
import { RepartoInvalido } from './costeo/errores.js';
import { DocumentoInvalido } from './errores-de-kardex.js';

const entrada = (movimientoId: string, costoTotal: bigint, fecha = '2026-09-01') => ({
  movimientoId,
  articuloId: 'articulo-1',
  fecha,
  cantidad: 100_0000n,
  costoTotal,
});

const ajuste = (cambios: Partial<AjusteDeCostoDeOrigenEscrito> = {}): AjusteDeCostoDeOrigenEscrito => ({
  fecha: '2026-09-21',
  modulo: 'cultivos',
  documentoDeOrigenId: 'cierre-1',
  montoCentavos: 3_001n,
  observaciones: null,
  entradas: [entrada('m1', 20_000n), entrada('m2', 10_000n)],
  ...cambios,
});

describe('planDeAjusteDeCostoDeOrigen', () => {
  it('un monto positivo es un costo adicional de solo valor, ligado a su origen y repartido por el valor', () => {
    const plan = planDeAjusteDeCostoDeOrigen(ajuste());

    expect(plan).toMatchObject({
      clase: 'costo_adicional',
      bodegaId: null,
      moduloDeOrigen: 'cultivos',
      documentoDeOrigenId: 'cierre-1',
      soporte: null,
    });
    expect(plan.renglones.map((r) => [r.movimientoDeOrigenId, r.reparto])).toEqual([
      ['m1', { base: 'valor', parte: 2_001n }],
      ['m2', { base: 'valor', parte: 1_000n }],
    ]);
  });

  it('un monto negativo es una rebaja de costo con las partes en negativo que suman el monto', () => {
    const plan = planDeAjusteDeCostoDeOrigen(ajuste({ montoCentavos: -3_001n }));

    expect(plan.clase).toBe('rebaja_de_costo');
    const suma = plan.renglones.reduce((total, r) => total + r.reparto!.parte, 0n);
    expect(suma).toBe(-3_001n);
  });

  it('no incluye entradas a las que no les toca nada', () => {
    const plan = planDeAjusteDeCostoDeOrigen(
      ajuste({ montoCentavos: 1n, entradas: [entrada('m1', 1n), entrada('m2', 1n)] }),
    );

    expect(plan.renglones).toHaveLength(1);
  });

  it('rechaza el monto cero, sin entradas, repetidas o con fecha anterior a una entrada', () => {
    expect(() => planDeAjusteDeCostoDeOrigen(ajuste({ montoCentavos: 0n }))).toThrow(DocumentoInvalido);
    expect(() => planDeAjusteDeCostoDeOrigen(ajuste({ entradas: [] }))).toThrow(DocumentoInvalido);
    expect(() => planDeAjusteDeCostoDeOrigen(ajuste({ entradas: [entrada('m1', 1n), entrada('m1', 1n)] }))).toThrow(
      DocumentoInvalido,
    );
    expect(() => planDeAjusteDeCostoDeOrigen(ajuste({ entradas: [entrada('m1', 1n, '2026-10-01')] }))).toThrow(
      DocumentoInvalido,
    );
  });

  it('con entradas sin valor no hay base para repartir', () => {
    expect(() => planDeAjusteDeCostoDeOrigen(ajuste({ entradas: [entrada('m1', 0n)] }))).toThrow(RepartoInvalido);
  });
});
