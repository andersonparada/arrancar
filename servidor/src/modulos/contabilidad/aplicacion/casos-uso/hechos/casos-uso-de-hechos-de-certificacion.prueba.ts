import { beforeEach, describe, expect, it } from 'vitest';
import { eventoRegistrado } from '../../../pruebas/escenario-de-hechos.soporte.js';
import {
  armarEscenarioDeCertificacion,
  certificada,
  enEfectivo,
  ENTREGA,
  facturaDelLibro,
  pendiente,
  recibo,
} from '../../../pruebas/escenario-de-certificacion.soporte.js';

let e: Awaited<ReturnType<typeof armarEscenarioDeCertificacion>>;

beforeEach(async () => {
  e = await armarEscenarioDeCertificacion();
});

const FEBRERO = '2026-06-02';
const aplicada = (montoCentavos: number, fecha = ENTREGA) => ({
  aplicaciones: [{ cargoId: 'cargo', montoCentavos, fecha }],
});

/** Las cifras de los casos A, B, P, R y L del dictamen del contador (§4). */
describe('venta entregada y certificada después', () => {
  it('A: pendiente, el dinero contra «Ventas por certificar»; certificada, la caja una sola vez', async () => {
    await e.avisar(pendiente());
    expect(e.saldos()).toEqual({ caja_de_ventas: 112_000, ventas_por_certificar: -112_000 });

    await e.avisar(certificada(), facturaDelLibro(), recibo());

    expect(e.saldos()).toEqual({ caja_de_ventas: 112_000, ingresos_por_ventas: -100_000, iva_debito_fiscal: -12_000 });
  });

  it('B: mixta de Q400.00 en efectivo y Q720.00 al crédito', async () => {
    await e.avisar(pendiente({ condicion: 'mixto', pagos: [enEfectivo(40_000)] }));
    expect(e.saldos()).toEqual({
      ...{ caja_de_ventas: 40_000, clientes_por_facturar: 72_000 },
      ventas_por_certificar: -112_000,
    });

    await e.avisar(certificada(), facturaDelLibro(), recibo(40_000));

    expect(e.saldos()).toMatchObject({ caja_de_ventas: 40_000, clientes: 72_000 });
    expect(e.saldos()).not.toHaveProperty('clientes_por_facturar');
    expect(e.saldos()).not.toHaveProperty('ventas_por_certificar');
  });

  it('P: el anticipo de un pedido sigue en su cuenta y se aplica al certificar', async () => {
    const anticipo = { cobroId: 'anticipo', fechaContable: undefined, aplicaciones: [] };
    await e.avisar(recibo(40_000, { ...anticipo, saldoAFavorCentavos: 40_000 }));
    await e.avisar(pendiente({ pagos: [enEfectivo(30_000)] }));
    expect(e.saldos()).toEqual({
      ...{ caja_de_ventas: 70_000, clientes_por_facturar: 82_000, ventas_por_certificar: -112_000 },
      anticipos_de_clientes: -40_000,
    });

    await e.avisar(certificada(), facturaDelLibro(), recibo(30_000));
    const aplicado = { cobroId: 'anticipo', clienteId: 'cliente', fecha: ENTREGA, montoCentavos: 40_000 };
    await e.avisar(eventoRegistrado('cuentas-por-cobrar.saldo_a_favor_aplicado', aplicado));

    expect(e.saldos()).toEqual({
      ...{ caja_de_ventas: 70_000, clientes: 42_000 },
      ...{ ingresos_por_ventas: -100_000, iva_debito_fiscal: -12_000 },
    });
  });

  it('L1: retiene 15 % del IVA; lo retenido espera en «Clientes por facturar» y queda en Clientes', async () => {
    const enBanco = { montoCentavos: 1_102_000, destinoDelDinero: 'banco', cobroId: null };
    const total = { totalCentavos: 1_120_000 };
    await e.avisar(pendiente({ ...total, pagos: [enBanco] }));
    expect(e.saldos()).toMatchObject({ banco_sin_modulo: 1_102_000, clientes_por_facturar: 18_000 });

    const lineas = [{ conceptoDeIngresoId: 'concepto', baseCentavos: 1_000_000, ivaCentavos: 120_000 }];
    await e.avisar(certificada(), facturaDelLibro(ENTREGA, { ...total, lineas }));
    await e.avisar(recibo(1_102_000, { destinoDelDinero: 'banco' }));

    expect(e.saldos()).toMatchObject({ banco_sin_modulo: 1_102_000, clientes: 18_000 });
    expect(e.saldos()).not.toHaveProperty('clientes_por_facturar');
  });

  it('L4: si pagó de más, la factura se registra igual y el exceso queda a favor', async () => {
    await e.avisar(pendiente({ totalCentavos: 1_120_000, pagos: [enEfectivo(1_120_000)] }));
    const lineas = [{ conceptoDeIngresoId: 'concepto', baseCentavos: 1_000_000, ivaCentavos: 120_000 }];
    await e.avisar(certificada(), facturaDelLibro(ENTREGA, { totalCentavos: 1_120_000, lineas }));
    await e.avisar(recibo(1_120_000, { ...aplicada(1_102_000), saldoAFavorCentavos: 18_000 }));

    expect(e.saldos()).toMatchObject({ caja_de_ventas: 1_120_000, anticipos_de_clientes: -18_000, clientes: 18_000 });
  });

  it('R: con tarjeta, lo cobrado queda en «Tarjeta por liquidar»', async () => {
    const conTarjeta = { montoCentavos: 112_000, destinoDelDinero: 'tarjeta_por_liquidar', cobroId: null };
    await e.avisar(pendiente({ pagos: [conTarjeta] }));
    expect(e.saldos()).toMatchObject({ tarjeta_por_liquidar: 112_000 });

    await e.avisar(certificada(), facturaDelLibro(), recibo(112_000, { destinoDelDinero: 'tarjeta_por_liquidar' }));

    expect(e.saldos()).toEqual({
      ...{ tarjeta_por_liquidar: 112_000, ingresos_por_ventas: -100_000, iva_debito_fiscal: -12_000 },
    });
  });

  it('sin dinero no se asienta: queda por clasificar', async () => {
    const evento = pendiente({ pagos: [{ montoCentavos: 112_000, destinoDelDinero: 'sin_dinero', cobroId: null }] });

    await e.avisar(evento);

    expect(e.hechos.de(evento.id)?.estado).toBe('con_error');
    expect(e.saldos()).toEqual({});
  });
});

describe('la fecha de lo que nace al certificar', () => {
  it('J1: facturada el mes siguiente, la pendiente se reversa con la fecha de la factura', async () => {
    await e.avisar(pendiente());
    await e.avisar(certificada(FEBRERO), facturaDelLibro(FEBRERO));
    await e.avisar(recibo(112_000, { fechaContable: FEBRERO, ...aplicada(112_000, FEBRERO) }));

    expect(e.saldos('2026-05')).toEqual({ caja_de_ventas: 112_000, ventas_por_certificar: -112_000 });
    expect(e.saldos('2026-06')).toEqual({
      ...{ ventas_por_certificar: 112_000, ingresos_por_ventas: -100_000, iva_debito_fiscal: -12_000 },
    });
  });

  it('J2: certificada después con fecha del mes de la entrega, la pendiente es como si no hubiera existido', async () => {
    await e.avisar(pendiente());
    await e.avisar(certificada(), facturaDelLibro(), recibo());

    expect(e.saldos('2026-06')).toEqual({});
    expect(e.partidasAutomaticas().filter((p) => p.instantanea().estado === 'anulada')).toHaveLength(1);
  });

  it('J3: con el mes de la entrega ya cerrado, factura y reversa caen el primer día abierto', async () => {
    await e.avisar(pendiente());
    e.periodos.poner(2026, 5, 'cerrado');

    await e.avisar(certificada(), facturaDelLibro(), recibo());

    expect(e.saldos('2026-05')).toEqual({ caja_de_ventas: 112_000, ventas_por_certificar: -112_000 });
    expect(e.saldos('2026-06')).toEqual({
      ...{ ventas_por_certificar: 112_000, ingresos_por_ventas: -100_000, iva_debito_fiscal: -12_000 },
    });
  });

  it('si la certificación llega antes que la cuenta enlazada, espera y al reprocesar no queda nada', async () => {
    e.dependencias.enlaces.cuentaDe = enlaceQueFalta(e.dependencias.enlaces, 'ventas_por_certificar');
    const [venta, factura] = [pendiente(), certificada()];
    await e.avisar(venta);
    await e.avisar(factura);
    expect([e.hechos.de(venta.id)?.estado, e.hechos.de(factura.id)?.estado]).toEqual(['con_error', 'con_error']);

    e.dependencias.enlaces.cuentaDe = enlaceQueFalta(e.dependencias.enlaces, null);
    await e.reprocesar();

    expect(e.saldos()).toEqual({});
  });
});

describe('anulada sin certificar, y lo que no se certifica desde la venta', () => {
  const anulada = (cambios: object = {}) =>
    eventoRegistrado('cuentas-por-cobrar.venta_anulada', {
      ...{ ventaId: 'venta', clase: 'formal', pendienteDeCertificar: true, entregada: true, fecha: FEBRERO },
      ...cambios,
    });

  it('J5: anulada, se deshace la pendiente con la fecha de la anulación', async () => {
    await e.avisar(pendiente());
    await e.avisar(anulada());

    expect(e.saldos()).toEqual({});
    expect(e.saldos('2026-06')).toEqual({ caja_de_ventas: -112_000, ventas_por_certificar: 112_000 });
  });

  it('J6: sin devolver el dinero, un anticipo normal lo vuelve a la caja', async () => {
    await e.avisar(pendiente());
    await e.avisar(anulada());
    const anticipo = { cobroId: 'anticipo', fecha: FEBRERO, fechaContable: undefined, aplicaciones: [] };
    await e.avisar(recibo(112_000, { ...anticipo, saldoAFavorCentavos: 112_000 }));

    expect(e.saldos()).toEqual({ caja_de_ventas: 112_000, anticipos_de_clientes: -112_000 });
  });

  it('«Venta con factura» del portal sigue sin partida, igual que antes', async () => {
    const delPortal = pendiente({ pendienteDeCertificar: undefined });

    await e.avisar(delPortal);
    await e.avisar(anulada({ pendienteDeCertificar: undefined }));

    expect(e.hechos.de(delPortal.id)?.estado).toBe('sin_partida');
    expect(e.saldos()).toEqual({});
  });

  it('un cobro con tarjeta que no nace de una certificación sigue sin registrarse solo', async () => {
    const cobro = recibo(40_000, { fechaContable: undefined, destinoDelDinero: 'tarjeta_por_liquidar' });

    await e.avisar(cobro);

    expect(e.hechos.de(cobro.id)?.estado).toBe('con_error');
    expect(e.saldos()).toEqual({});
  });
});

describe('contado a consumidor final sin ficha', () => {
  it('la factura carga directo a donde entró el dinero, sin pasar por Clientes', async () => {
    await e.avisar(pendiente({ clienteId: null }));
    await e.avisar(
      certificada(),
      facturaDelLibro(ENTREGA, { clienteId: null, cobradoEnLaVenta: [enEfectivo(112_000)] }),
    );

    expect(e.saldos()).toEqual({ caja_de_ventas: 112_000, ingresos_por_ventas: -100_000, iva_debito_fiscal: -12_000 });
  });
});

type Enlaces = Awaited<ReturnType<typeof armarEscenarioDeCertificacion>>['dependencias']['enlaces'];
const originales = new WeakMap<Enlaces, Enlaces['cuentaDe']>();

/** El mismo lector de enlaces, pero sin el del rol que se diga. */
function enlaceQueFalta(enlaces: Enlaces, falta: string | null): Enlaces['cuentaDe'] {
  const original = originales.get(enlaces) ?? enlaces.cuentaDe.bind(enlaces);
  originales.set(enlaces, original);
  return async (rol, llave) => (rol === falta ? null : original(rol, llave));
}
