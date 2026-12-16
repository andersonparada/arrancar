import { describe, expect, it } from 'vitest';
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
    const reparto = repartirCargos([pago({})], {
      saldos: saldos(['r1', 'aguinaldo', 150_000]),
      registrarProvisiones: true,
    });

    expect(reparto.get(0)).toEqual({ contraProvisionCentavos: 100_000, excesoCentavos: 0 });
  });

  it('con provisión parcial, la carga hasta el saldo y el exceso va al gasto', () => {
    const reparto = repartirCargos([pago({})], {
      saldos: saldos(['r1', 'aguinaldo', 60_000]),
      registrarProvisiones: true,
    });

    expect(reparto.get(0)).toEqual({ contraProvisionCentavos: 60_000, excesoCentavos: 40_000 });
  });

  it('sin saldo o con saldo deudor no carga nada', () => {
    const sin = repartirCargos([pago({})], { saldos: new Map(), registrarProvisiones: true });
    const deudor = repartirCargos([pago({})], {
      saldos: saldos(['r1', 'aguinaldo', -5_000]),
      registrarProvisiones: true,
    });

    expect(sin.get(0)).toEqual({ contraProvisionCentavos: 0, excesoCentavos: 100_000 });
    expect(deudor.get(0)).toEqual({ contraProvisionCentavos: 0, excesoCentavos: 100_000 });
  });

  it('consume el saldo en orden con varias líneas del mismo tipo (aguinaldo de dos períodos)', () => {
    const reparto = repartirCargos(
      [pago({ indice: 0, montoCentavos: 70_000 }), pago({ indice: 1, montoCentavos: 70_000 })],
      { saldos: saldos(['r1', 'aguinaldo', 100_000]), registrarProvisiones: true },
    );

    expect(reparto.get(0)).toEqual({ contraProvisionCentavos: 70_000, excesoCentavos: 0 });
    expect(reparto.get(1)).toEqual({ contraProvisionCentavos: 30_000, excesoCentavos: 40_000 });
  });

  it('el temporero recontratado no mezcla el saldo de su relación anterior (A6)', () => {
    const reparto = repartirCargos([pago({ relacionId: 'r2' })], {
      saldos: saldos(['r1', 'aguinaldo', 500_000]),
      registrarProvisiones: true,
    });

    expect(reparto.get(0)).toEqual({ contraProvisionCentavos: 0, excesoCentavos: 100_000 });
  });

  it('cada tipo usa su propia provisión', () => {
    const reparto = repartirCargos([pago({ tipo: 'bono_14' })], {
      saldos: saldos(['r1', 'aguinaldo', 500_000]),
      registrarProvisiones: true,
    });

    expect(reparto.get(0)?.contraProvisionCentavos).toBe(0);
  });

  it('sin registrar provisiones, todo va directo al gasto', () => {
    const reparto = repartirCargos([pago({})], {
      saldos: saldos(['r1', 'aguinaldo', 500_000]),
      registrarProvisiones: false,
    });

    expect(reparto.get(0)).toEqual({ contraProvisionCentavos: 0, excesoCentavos: 100_000 });
  });
});

describe('liberarAlTerminar (P-33)', () => {
  it('libera lo que sobra de las cuatro provisiones después de lo cargado', () => {
    const liberaciones = liberarAlTerminar(['r1'], {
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
    const liberaciones = liberarAlTerminar(['r1'], {
      saldos: saldos(['r1', 'aguinaldo', 100_000], ['r1', 'bono_14', -3_000]),
      cargados: new Map([[llaveDeSaldo('r1', 'aguinaldo'), 100_000]]),
    });

    expect(liberaciones).toEqual([]);
  });

  it('puede limitarse a ciertos tipos', () => {
    const liberaciones = liberarAlTerminar(['r1'], {
      saldos: saldos(['r1', 'aguinaldo', 10_000], ['r1', 'vacaciones', 10_000]),
      cargados: new Map(),
      tipos: ['aguinaldo'],
    });

    expect(liberaciones.map(({ tipo }) => tipo)).toEqual(['aguinaldo']);
  });
});
