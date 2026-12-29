/** FEL-C3: entregar un pedido con certificador cuando el anticipo rebotó, y dos peticiones a la vez. */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { registrarCliente } from './soporte/escenario-de-ventas.js';
import { hacerAgenteElCliente } from './soporte/escenario-de-retenciones-de-venta.js';
import { existenciaDe } from './ventas-con-descarga.soporte.js';
import { P, VENTAS } from './ventas-y-cobros.soporte.js';
import {
  prepararConCertificador,
  solicitudDe,
  venderCertificada,
  ventaCertificada,
  type EscenarioConCertificador,
} from './ventas-con-certificador.soporte.js';

const entorno = usarEntornoApi();
let e: EscenarioConCertificador;

beforeAll(async () => {
  e = await prepararConCertificador(entorno, 'entregaalafel');
});

const vender = async (cambios: Record<string, unknown> = {}) => {
  const respuesta = await venderCertificada(e, cambios);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo;
};

/** Un cliente marcado como contribuyente especial, que retiene al pagar. */
async function clienteQueRetiene(nombre: string, nit: string) {
  const agente = await registrarCliente(e.cuenta, nombre, { nit });
  await hacerAgenteElCliente(
    { ...e, terceroId: agente.terceroId } as unknown as Parameters<typeof hacerAgenteElCliente>[0],
    { agenteDeRetencionIva: 'contribuyente_especial' },
  );
  return agente;
}

const rechazarElCheque = async (ventaId: string) => {
  const [recibo] = await comoPropietario<{ id: string }>(
    'select id from cuentas_por_cobrar.cobros where venta_id = $1',
    [ventaId],
  );
  const rechazo = await e.dueno.post(`/api/${P}/cobros/${recibo!.id}/rechazar`, {
    ...{ motivo: 'Sin fondos', yaSalioDeLaCaja: true },
  });
  expect(rechazo.estado, JSON.stringify(rechazo.cuerpo)).toBe(200);
};

/** Un pedido de Q1,120.00 con cambiaria cuyo anticipo de Q500.00 en cheque rebotó. */
async function pedidoConChequeRebotado() {
  const cheque = { medioId: e.medios.cheque, monto: '500.00', referencia: '8812', bancoDelCheque: 'Industrial' };
  const tomado = await vender({
    ...{ formaId: e.formaCambiariaId, clienteId: e.clienteId, condicion: 'mixto', pagos: [cheque] },
    ...{ entrega: 'pendiente', anticipo: { naturaleza: 'bien' } },
  });
  await rechazarElCheque(tomado.id);
  return tomado;
}

const abonosDe = async (ventaId: string) => (await solicitudDe(ventaId))!.documento.abonos;

describe('un pedido cuyo anticipo rebotó', () => {
  it('la cambiaria sale con el abono por todo lo que el cliente debe', async () => {
    const tomado = await pedidoConChequeRebotado();

    const entregado = await e.dueno.post(`${VENTAS}/${tomado.id}/entregar`, { pagos: [] });

    expect(entregado.estado, JSON.stringify(entregado.cuerpo)).toBe(200);
    expect(await abonosDe(tomado.id)).toMatchObject([{ montoCentavos: 112_000 }]);
  });

  it('si al entregar cobra una parte, el abono es por lo que falta', async () => {
    const tomado = await pedidoConChequeRebotado();

    const entregado = await e.dueno.post(`${VENTAS}/${tomado.id}/entregar`, {
      pagos: [{ medioId: e.medios.efectivo, monto: '620.00' }],
    });

    expect(entregado.estado, JSON.stringify(entregado.cuerpo)).toBe(200);
    expect(await abonosDe(tomado.id)).toMatchObject([{ montoCentavos: 50_000 }]);
  });

  it('cobrado por completo, la cambiaria dice qué hacer y no entrega', async () => {
    const tomado = await pedidoConChequeRebotado();

    const entregado = await e.dueno.post(`${VENTAS}/${tomado.id}/entregar`, {
      pagos: [{ medioId: e.medios.efectivo, monto: '1120.00' }],
    });

    expect(entregado.cuerpo.error?.codigo, JSON.stringify(entregado.cuerpo)).toBe('cambiaria_sin_saldo');
    expect(await solicitudDe(tomado.id)).toBeNull();
  });

  it('a quien retiene, lo que rebotó no cuenta contra el neto que se le puede cobrar', async () => {
    const agente = await clienteQueRetiene('Retiene con cheque', '33333335');
    const tomado = await vender({
      ...{ clienteId: agente.clienteId, condicion: 'mixto', entrega: 'pendiente', anticipo: { naturaleza: 'bien' } },
      lineas: [{ productoId: e.maizId, cantidad: '100' }],
      pagos: [{ medioId: e.medios.cheque, monto: '500.00', referencia: '9901', bancoDelCheque: 'Industrial' }],
    });
    await rechazarElCheque(tomado.id);

    const entregado = await e.dueno.post(`${VENTAS}/${tomado.id}/entregar`, {
      pagos: [{ medioId: e.medios.efectivo, monto: '11020.00' }],
    });

    expect(entregado.estado, JSON.stringify(entregado.cuerpo)).toBe(200);
  });
});

describe('dos a la vez', () => {
  it('dos envíos de la misma venta dejan una sola venta con una sola factura pedida', async () => {
    const pedido = ventaCertificada(e);
    const antes = await existenciaDe(e.articuloId);

    const respuestas = await Promise.all([1, 2].map(() => e.dueno.post(`${VENTAS}/con-certificador`, pedido)));

    expect(respuestas.map((r) => r.estado)).toEqual([201, 201]);
    expect(respuestas[0]!.cuerpo.id).toBe(respuestas[1]!.cuerpo.id);
    expect(antes - (await existenciaDe(e.articuloId))).toBe(10);
  });

  it('dos entregas del mismo pedido: una sola entrega, un solo cobro y una sola factura pedida', async () => {
    const tomado = await vender({
      ...{ clienteId: e.clienteId, entrega: 'pendiente', anticipo: { naturaleza: 'bien' } },
      pagos: [{ medioId: e.medios.efectivo, monto: '500.00' }],
    });
    const entregar = () =>
      e.dueno.post(`${VENTAS}/${tomado.id}/entregar`, { pagos: [{ medioId: e.medios.efectivo, monto: '620.00' }] });

    const respuestas = await Promise.all([entregar(), entregar()]);

    expect(respuestas.map((r) => r.estado).filter((estado) => estado === 200)).toHaveLength(1);
    const [total] = await comoPropietario<{ solicitudes: number; pagos: number }>(
      `select (select count(*)::int from facturacion_fel.solicitudes where documento_dueno_id = $1) as solicitudes,
              (select count(*)::int from cuentas_por_cobrar.pagos_de_venta where venta_id = $1) as pagos`,
      [tomado.id],
    );
    expect(total).toEqual({ solicitudes: 1, pagos: 2 });
  });
});
