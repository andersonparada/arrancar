import { describe, expect, it } from 'vitest';
import { cierreDelPeriodoCerrado } from './periodos-de-prestacion.js';
import { llaveDeSaldo, repartirCargos, type PagoContraProvision } from './cargo-a-provisiones.js';
import { liberarAlTerminar } from './liberacion.js';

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

describe('el Bono 14 de julio de 2027 (confirmación del contador, PL-20b)', () => {
  const repartir = (pago: number, saldo: number) =>
    repartirCargos(
      [{ indice: 0, relacionId: 'r', tipo: 'bono_14', montoCentavos: pago }],
      new Map([[llaveDeSaldo('r', 'bono_14'), saldo]]),
    ).get(0);

  it.each([
    { caso: '1: julio sin anticipo', pago: 420_000, saldo: 420_000, gasto: 0 },
    { caso: '2: julio con el anticipo declarado en el saldo inicial', pago: 320_000, saldo: 320_000, gasto: 0 },
    { caso: '3a: anticipo de abril, contra el período ya pagado', pago: 100_000, saldo: 0, gasto: 100_000 },
    { caso: '3b: julio tras el anticipo (quedan Q1,000 sin liberar)', pago: 320_000, saldo: 420_000, gasto: 0 },
    { caso: '4: finiquito de mayo tras el anticipo (sobran Q995.21)', pago: 285_479, saldo: 385_000, gasto: 0 },
    { caso: 'planilla que termina el 27 de junio: va todo al gasto', pago: 420_000, saldo: 0, gasto: 420_000 },
  ])('$caso', ({ pago, saldo, gasto }) => {
    expect(repartir(pago, saldo)).toEqual({ contraProvisionCentavos: pago - gasto, excesoCentavos: gasto });
  });

  it('la planilla del 27 de junio toma el corte de 2026 y la del 30, el de 2027', () => {
    expect(cierreDelPeriodoCerrado('bono_14', '2027-06-27')).toBe('2026-06-30');
    expect(cierreDelPeriodoCerrado('bono_14', '2027-06-30')).toBe('2027-06-30');
  });
});
