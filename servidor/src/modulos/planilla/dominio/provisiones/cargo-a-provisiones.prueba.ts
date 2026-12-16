import { describe, expect, it } from 'vitest';
import { llaveDeSaldo, repartirCargos, type PagoContraProvision } from './cargo-a-provisiones.js';
import { liberarAlTerminar, sobranteDeAnuales, type AnualPagado } from './liberacion.js';

const pago = (cambios: Partial<PagoContraProvision>): PagoContraProvision => ({
  indice: 0,
  relacionId: 'r1',
  tipo: 'aguinaldo',
  montoCentavos: 100_000,
  ...cambios,
});

const saldos = (...partes: [string, 'aguinaldo' | 'bono_14' | 'vacaciones' | 'indemnizacion', number][]) =>
  new Map(partes.map(([relacionId, tipo, monto]) => [llaveDeSaldo(relacionId, tipo), monto]));

describe('repartirCargos (C2)', () => {
  it('con provisión suficiente, todo lo pagado carga la provisión y nada va al gasto', () => {
    const reparto = repartirCargos([pago({})], saldos(['r1', 'aguinaldo', 150_000]));

    expect(reparto.get(0)).toEqual({ contraProvisionCentavos: 100_000, excesoCentavos: 0 });
  });

  it('con provisión parcial, la carga hasta el saldo y el exceso va al gasto', () => {
    const reparto = repartirCargos([pago({})], saldos(['r1', 'aguinaldo', 60_000]));

    expect(reparto.get(0)).toEqual({ contraProvisionCentavos: 60_000, excesoCentavos: 40_000 });
  });

  it('sin saldo o con saldo deudor no carga nada', () => {
    const sin = repartirCargos([pago({})], new Map());
    const deudor = repartirCargos([pago({})], saldos(['r1', 'aguinaldo', -5_000]));

    expect(sin.get(0)).toEqual({ contraProvisionCentavos: 0, excesoCentavos: 100_000 });
    expect(deudor.get(0)).toEqual({ contraProvisionCentavos: 0, excesoCentavos: 100_000 });
  });

  it('consume el saldo en orden con varias líneas del mismo tipo (aguinaldo de dos períodos)', () => {
    const reparto = repartirCargos(
      [pago({ indice: 0, montoCentavos: 70_000 }), pago({ indice: 1, montoCentavos: 70_000 })],
      saldos(['r1', 'aguinaldo', 100_000]),
    );

    expect(reparto.get(0)).toEqual({ contraProvisionCentavos: 70_000, excesoCentavos: 0 });
    expect(reparto.get(1)).toEqual({ contraProvisionCentavos: 30_000, excesoCentavos: 40_000 });
  });

  it('el temporero recontratado no mezcla el saldo de su relación anterior (A6)', () => {
    const reparto = repartirCargos([pago({ relacionId: 'r2' })], saldos(['r1', 'aguinaldo', 500_000]));

    expect(reparto.get(0)).toEqual({ contraProvisionCentavos: 0, excesoCentavos: 100_000 });
  });

  it('cada tipo usa su propia provisión', () => {
    const reparto = repartirCargos([pago({ tipo: 'bono_14' })], saldos(['r1', 'aguinaldo', 500_000]));

    expect(reparto.get(0)?.contraProvisionCentavos).toBe(0);
  });
});

describe('liberarAlTerminar (P-33)', () => {
  it('libera lo que sobra de las cuatro provisiones después de lo cargado', () => {
    const liberaciones = liberarAlTerminar([{ relacionId: 'r1' }], {
      saldos: saldos(['r1', 'aguinaldo', 100_000], ['r1', 'vacaciones', 30_000], ['r1', 'indemnizacion', 80_000]),
      cargados: new Map([[llaveDeSaldo('r1', 'aguinaldo'), 60_000]]),
    });

    expect(liberaciones).toEqual([
      { relacionId: 'r1', tipo: 'aguinaldo', montoCentavos: 40_000 },
      { relacionId: 'r1', tipo: 'vacaciones', montoCentavos: 30_000 },
      { relacionId: 'r1', tipo: 'indemnizacion', montoCentavos: 80_000 },
    ]);
  });

  it('no libera lo agotado ni lo deudor', () => {
    const liberaciones = liberarAlTerminar([{ relacionId: 'r1' }], {
      saldos: saldos(['r1', 'aguinaldo', 100_000], ['r1', 'bono_14', -3_000]),
      cargados: new Map([[llaveDeSaldo('r1', 'aguinaldo'), 100_000]]),
    });

    expect(liberaciones).toEqual([]);
  });

  it('puede limitarse a ciertos tipos de una relación (la indemnización retenida no se libera)', () => {
    const liberaciones = liberarAlTerminar([{ relacionId: 'r1', tipos: ['aguinaldo'] }], {
      saldos: saldos(['r1', 'aguinaldo', 10_000], ['r1', 'vacaciones', 10_000], ['r1', 'indemnizacion', 5_000]),
      cargados: new Map(),
    });

    expect(liberaciones.map(({ tipo }) => tipo)).toEqual(['aguinaldo']);
  });
});

describe('sobranteDeAnuales (liberar al pagar)', () => {
  const anual = (cambios: Partial<AnualPagado>): AnualPagado => ({
    relacionId: 'r1',
    tipo: 'aguinaldo',
    saldoDelPeriodoCentavos: 300_000,
    cargadoAhoraCentavos: 150_000,
    pagadoAhoraCentavos: 150_000,
    calculadoDelPeriodoCentavos: 300_000,
    pagadoAntesCentavos: 0,
    ...cambios,
  });

  it('la mitad pagada en diciembre no libera nada: el pasivo es lo que falta pagar (Decreto 76-78, art. 2)', () => {
    expect(sobranteDeAnuales([anual({})])).toEqual([]);
  });

  it('la otra mitad en enero completa el pago y no deja sobrante', () => {
    expect(sobranteDeAnuales([anual({ saldoDelPeriodoCentavos: 150_000, pagadoAntesCentavos: 150_000 })])).toEqual([]);
  });

  it('con el pago completo libera lo que sobra del período cerrado', () => {
    const liberaciones = sobranteDeAnuales([
      anual({ saldoDelPeriodoCentavos: 325_000, cargadoAhoraCentavos: 300_000, pagadoAhoraCentavos: 300_000 }),
    ]);

    expect(liberaciones).toEqual([{ relacionId: 'r1', tipo: 'aguinaldo', montoCentavos: 25_000 }]);
  });

  it('sin un devengo calculado por Planilla no se sabe si el pago es completo y no libera', () => {
    expect(
      sobranteDeAnuales([
        anual({ calculadoDelPeriodoCentavos: 0, cargadoAhoraCentavos: 300_000, pagadoAhoraCentavos: 300_000 }),
      ]),
    ).toEqual([]);
  });

  it('lo que va al gasto por falta de provisión también cuenta como pagado del período', () => {
    const liberaciones = sobranteDeAnuales([
      anual({ saldoDelPeriodoCentavos: 325_000, cargadoAhoraCentavos: 150_000, pagadoAhoraCentavos: 300_000 }),
    ]);

    expect(liberaciones).toEqual([{ relacionId: 'r1', tipo: 'aguinaldo', montoCentavos: 175_000 }]);
  });
});
