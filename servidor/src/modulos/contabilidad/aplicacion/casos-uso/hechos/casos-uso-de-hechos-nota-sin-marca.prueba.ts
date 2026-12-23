import { beforeEach, describe, expect, it } from 'vitest';
import {
  armarEscenarioDeLaPuente,
  compraDeLaNota,
  facturaDeActivo,
  notaAplicada,
  notaQuitada,
  notaSinMarca,
  type EscenarioDeLaPuente,
} from '../../../pruebas/escenario-de-salidas-de-la-puente.soporte.js';

/** CT-ORI-g: la nota de crédito sin marca aplicada a un activo, y su anulación. */
let e: EscenarioDeLaPuente;

beforeEach(async () => {
  e = await armarEscenarioDeLaPuente();
});

const saldos = () => ({
  activo: e.saldo(e.cuentas.activo),
  puente: e.saldo(e.cuentas.puente),
  transitoria: e.saldo(e.cuentas.transitoria),
});

describe('anular una nota sin marca aplicada antes del inicio contable', () => {
  const fecha = '2025-12-15';

  it.each([
    ['en un activo', {}],
    ['en una mejora', { enMejora: true }],
  ])('%s: la puente queda en cero y el importe en la transitoria', async (_caso, donde) => {
    const aplicada = notaAplicada({ fecha, ...donde });
    await e.avisar(aplicada);
    expect(e.hechos.de(aplicada.id)!.estado).toBe('anterior_al_inicio');

    await e.avisar(notaQuitada({ fecha: '2026-02-10', ...donde }));

    expect(saldos()).toEqual({ activo: 100_000, puente: 0, transitoria: -100_000 });
  });

  it('sin crédito fiscal va el costo completo, en una sola línea de la transitoria', async () => {
    const compra = compraDeLaNota({ costoCentavos: 112_000, ivaNoAcreditableCentavos: 12_000 });

    await e.avisar(notaAplicada({ fecha, compra }), notaQuitada({ fecha: '2026-02-10', compra }));

    expect(saldos()).toEqual({ activo: 112_000, puente: 0, transitoria: -112_000 });
  });

  it('anulada también antes del inicio, no lleva partida', async () => {
    await e.avisar(notaAplicada({ fecha }), notaQuitada({ fecha: '2025-12-20' }));

    expect(e.partidasAutomaticas()).toEqual([]);
  });

  it('vuelta a aplicar, la puente y la transitoria quedan en cero', async () => {
    await e.avisar(notaAplicada({ fecha }), notaQuitada({ fecha: '2026-02-10' }));
    await e.avisar(notaAplicada({ clave: 'otra-vez', fecha: '2026-02-11' }));

    // La apertura recogió la nota: al aplicarla ahora va contra la transitoria.
    expect(saldos()).toEqual({ activo: 0, puente: 0, transitoria: 0 });
  });
});

/** La nota de 2026 aplicada y quitada en 2027: la vuelta abona otros ingresos. */
const notaDeOtroAnio = async (compra = compraDeLaNota()) => {
  await e.avisar(facturaDeActivo(), notaSinMarca('2026-03-12'));
  await e.avisar(notaAplicada({ fecha: '2026-11-10', compra }), notaQuitada({ fecha: '2027-01-12', compra }));
};

const resultadosDe = (ejercicio: number) => ({
  gasto: e.saldo(e.cuentas.gasto, ejercicio),
  recuperacion: e.saldo(e.cuentas.recuperacion, ejercicio),
  iva: e.saldo(e.cuentas.ivaNoAcreditable, ejercicio),
  ajustes: e.saldo(e.cuentas.ajustes, ejercicio),
});

describe('la nota sin marca en un año posterior al suyo usa la historia de la línea', () => {
  it('aplicada por primera vez va entera a ajustes', async () => {
    await e.avisar(facturaDeActivo(), notaSinMarca('2026-03-12'));

    await e.avisar(notaAplicada({ fecha: '2027-01-15' }));

    expect(resultadosDe(2027)).toEqual({ gasto: 0, recuperacion: 0, iva: 0, ajustes: 100_000 });
    // En la puente queda solo la factura sin capitalizar.
    expect(e.saldo(e.cuentas.puente)).toBe(100_000);
  });

  it('vuelta a aplicar el año en que se quitó, va al gasto de su concepto y los resultados del año quedan en cero', async () => {
    await notaDeOtroAnio();

    await e.avisar(notaAplicada({ clave: 'otra', fecha: '2027-01-15' }));

    expect(resultadosDe(2027)).toEqual({ gasto: 100_000, recuperacion: -100_000, iva: 0, ajustes: 0 });
    expect(e.saldo(e.cuentas.puente)).toBe(100_000);
  });

  it('por partes y sin crédito fiscal: al gasto solo lo que las vueltas abonaron; el resto a ajustes', async () => {
    e.enlaces.enlazar('iva_no_acreditable', e.cuentas.ivaNoAcreditable);
    const parte = compraDeLaNota({ costoCentavos: 67_200, ivaNoAcreditableCentavos: 7_200 });
    await e.avisar(facturaDeActivo(), notaSinMarca('2026-03-12', { ivaNoAcreditableCentavos: 12_000 }));
    await e.avisar(
      notaAplicada({ fecha: '2026-11-10', compra: parte }),
      notaQuitada({ fecha: '2027-01-12', compra: parte }),
    );
    const entera = compraDeLaNota({ costoCentavos: 112_000, ivaNoAcreditableCentavos: 12_000 });

    await e.avisar(notaAplicada({ clave: 'otra', fecha: '2027-01-15', compra: entera }));

    // Lo que la vuelta abonó (Q672.00 a otros ingresos) se compensa: Q600.00 al gasto y Q72.00 al IVA.
    expect(resultadosDe(2027)).toEqual({ gasto: 60_000, recuperacion: -67_200, iva: 7_200, ajustes: 44_800 });

    await e.avisar(notaQuitada({ clave: 'otra', fecha: '2028-01-10', compra: entera }));

    // Lo del gasto se abona a otros ingresos y lo de ajustes vuelve a ajustes, aunque sea una cuenta de resultados.
    expect(resultadosDe(2028)).toEqual({ gasto: 0, recuperacion: -67_200, iva: 0, ajustes: -44_800 });
    expect(e.saldo(e.cuentas.puente)).toBe(100_000);
  });
});

describe('el IVA no acreditable de una nota que abonó otros ingresos', () => {
  const compra = compraDeLaNota({ costoCentavos: 112_000, ivaNoAcreditableCentavos: 12_000 });
  /** Una nota sobre una factura de un ejercicio cerrado: abona otros ingresos y no el gasto. */
  const notaDeFacturaCerrada = async () => {
    await e.avisar(notaSinMarca('2026-03-12', { ivaNoAcreditableCentavos: 12_000, fechaDeLaFactura: '2025-11-10' }));
  };

  it.each([
    ['con cuenta propia, cada cuenta recibe lo que la nota le abonó', true],
    ['sin cuenta propia, todo va a otros ingresos', false],
  ])('%s; al quitarla vuelve a quedar como la dejó la nota', async (_caso, conCuentaPropia) => {
    if (conCuentaPropia) e.enlaces.enlazar('iva_no_acreditable', e.cuentas.ivaNoAcreditable);
    await notaDeFacturaCerrada();
    const conLaNota = resultadosDe(2026);
    expect(conLaNota.recuperacion).toBe(conCuentaPropia ? -100_000 : -112_000);

    await e.avisar(notaAplicada({ fecha: '2026-03-15', compra }));

    expect(resultadosDe(2026)).toEqual({ gasto: 0, recuperacion: 0, iva: 0, ajustes: 0 });
    expect(e.saldo(e.cuentas.puente)).toBe(0);

    await e.avisar(notaQuitada({ fecha: '2026-03-20', compra }));

    expect(resultadosDe(2026)).toEqual(conLaNota);
    expect(e.saldo(e.cuentas.puente)).toBe(0);
  });
});
