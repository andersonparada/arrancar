/** CT-ORI-m, H8: lo que se reclasifica sale de la cuenta que de verdad lo recibió, no de la enlazada hoy. */
import { beforeEach, describe, expect, it } from 'vitest';
import {
  armarEscenarioDeCostoAsignado,
  asignado,
  delMovimiento,
  factura,
  movimiento,
} from '../../../pruebas/escenario-de-costo-asignado.soporte.js';
import { datosDeFactura, eventoRegistrado } from '../../../pruebas/escenario-de-hechos.soporte.js';
import { saldoDe, saldosDe } from '../../../pruebas/saldos-de-partidas.soporte.js';

type Escenario = Awaited<ReturnType<typeof armarEscenarioDeCostoAsignado>>;
let s: Escenario;
let e: Escenario['e'];
let c1: string;

beforeEach(async () => {
  s = await armarEscenarioDeCostoAsignado();
  e = s.e;
  c1 = e.cuentasDeHechos.gasto.id;
});

const cuentaDeGasto = async (codigo: string) =>
  (
    await e.crearDetalle({
      ...{ codigo, nombre: `Gasto ${codigo}`, tipo: 'resultados', rubro: 'gastos_de_administracion' },
      ...{ claseDeFlujo: 'operacion', naturaleza: 'deudora' },
    })
  ).id;
const cuentaDeBalance = async (numero: number) => {
  if (numero === 1) await e.crearDetalle({ codigo: '1.0', nombre: 'Otros activos', esDeDetalle: false, rubro: null });
  return (await e.crearDetalle({ codigo: `1.0.0${numero}`, nombre: `Balance ${numero}` })).id;
};
const enlazarGasto = (cuentaId: string) => e.enlaces.enlazar('gasto_por_concepto', cuentaId, 'concepto-1');
const concepto = (conceptoId: string, cuentaId: string) => e.enlaces.enlazar('concepto_bancario', cuentaId, conceptoId);
const enProceso = () => s.cuentas.enProceso;
/** Lo que se asigna de la factura con IVA acreditable: su base. */
const base = (cambios: Record<string, unknown> = {}) =>
  asignado({ montoCentavos: 100_000, ivaNoAcreditableCentavos: 0, ...cambios });

/** La factura con IVA acreditable: su gasto es la base. */
const conCredito = (cambios: Record<string, unknown> = {}) => factura({ lineas: datosDeFactura().lineas, ...cambios });

/** Una factura exenta por ese monto. */
const compraDe = (monto: number, documentoId: string) => {
  const linea = { ...datosDeFactura().lineas[0]!, baseCentavos: monto, ivaCentavos: 0, totalCentavos: monto };
  return factura({ documentoId, totalCentavos: monto, lineas: [linea] });
};

describe('H8: el gasto sale de la cuenta que lo recibió', () => {
  it('compra en C1 y enlace cambiado a C2: se abona C1', async () => {
    const c2 = await cuentaDeGasto('2.6');
    await e.avisar(conCredito());
    enlazarGasto(c2);

    await e.avisar(base());

    expect(saldoDe(e, c1)).toBe(0);
    expect(saldoDe(e, c2)).toBe(0);
    expect(saldoDe(e, enProceso())).toBe(100_000);
  });

  it('sin enlace hoy, de resultados, no espera', async () => {
    await e.avisar(conCredito());
    e.enlaces.quitar('gasto_por_concepto', 'concepto-1');
    const costo = base();

    await e.avisar(costo);

    expect(e.hechos.de(costo.id)?.estado).toBe('contabilizado');
    expect(saldoDe(e, c1)).toBe(0);
  });

  it('el IVA no acreditable sale de su cuenta aunque su enlace se haya quitado', async () => {
    const lineas = [{ ...datosDeFactura().lineas[0]!, ivaNoAcreditableCentavos: 12_000 }];
    await e.avisar(factura({ lineas }));
    expect(saldoDe(e, s.cuentas.ivaNoAcreditable)).toBe(12_000);
    e.enlaces.quitar('iva_no_acreditable');

    await e.avisar(asignado());

    expect(saldoDe(e, s.cuentas.ivaNoAcreditable)).toBe(0);
    expect(saldoDe(e, c1)).toBe(0);
  });

  it('el origen cargó una cuenta de balance y el enlace de hoy es de resultados: se abona la de balance', async () => {
    const b1 = await cuentaDeBalance(1);
    enlazarGasto(b1);
    await e.avisar(conCredito());
    const c2 = await cuentaDeGasto('2.6');
    enlazarGasto(c2);

    await e.avisar(base());

    expect(saldoDe(e, b1)).toBe(0);
    expect(saldoDe(e, c2)).toBe(0);
  });

  it('balance a balance sigue el enlace de hoy, que es donde se traslada el saldo', async () => {
    const [b1, b2] = [await cuentaDeBalance(1), await cuentaDeBalance(2)];
    enlazarGasto(b1);
    await e.avisar(conCredito());
    enlazarGasto(b2);

    await e.avisar(base());

    expect(saldoDe(e, b2)).toBe(-100_000);
  });

  it('lo repartido en dos cuentas se abona sin pasar de cada una', async () => {
    const c2 = await cuentaDeGasto('2.6');
    await e.avisar(compraDe(60_000, 'doc-1'));
    enlazarGasto(c2);
    await e.avisar(compraDe(40_000, 'doc-1'));
    expect([saldoDe(e, c1), saldoDe(e, c2)]).toEqual([60_000, 40_000]);

    await e.avisar(asignado({ montoCentavos: 100_000, baseCentavos: 100_000, ivaNoAcreditableCentavos: 0 }));

    expect(saldoDe(e, c1)).toBe(0);
    expect(saldoDe(e, c2)).toBe(0);
  });
});

/** Un movimiento de Q1,120.00 por X (cuenta C) reclasificado a Y, también en C: no dejó partida. */
const conceptoDe = (conceptoId: string) => ({
  ...{ conceptoId, claveDeSistema: null, actividadDeFlujo: 'operacion', montoCentavos: 112_000 },
});

const reclasificadoDeXaY = () =>
  eventoRegistrado('bancos.movimiento_reclasificado', {
    ...{ empresaId: 'e', movimientoId: 'mov-1', cuentaBancariaId: 'banco-1', tipo: 'debito', fecha: '2026-03-15' },
    conceptosAntes: [conceptoDe('concepto-1')],
    conceptosDespues: [conceptoDe('concepto-2')],
    ...{ marcadoAntes: false, marcadoDespues: false, revertido: false },
  });

describe('H8, punto 5: sin línea igual, la única cuenta con saldo del mismo rol', () => {
  it('Y pasa a balance después: se abona C, que es donde quedó', async () => {
    concepto('concepto-2', c1);
    await e.avisar(movimiento(), reclasificadoDeXaY());
    expect(saldoDe(e, c1)).toBe(112_000);
    const b = await cuentaDeBalance(1);
    concepto('concepto-2', b);

    await e.avisar(delMovimiento({ conceptoBancarioId: 'concepto-2' }));

    expect(saldoDe(e, c1)).toBe(0);
    expect(saldoDe(e, b)).toBe(0);
  });
});

describe('H8 y la fecha: la partida no queda antes que la que corrige', () => {
  it('una asignación de diciembre reabierto sobre una compra asentada en enero queda en enero', async () => {
    e.periodos.poner(2026, 12, 'cerrado');
    await e.avisar(conCredito({ fechaEmision: '2026-12-28', fechaDeEfecto: '2026-12-28' }));
    e.periodos.poner(2026, 12, 'abierto');

    await e.avisar(base({ fecha: '2026-12-29' }));

    expect(saldosDe(e, 2026)).toEqual({});
    expect(saldoDe(e, c1, 2027)).toBe(0);
  });
});
