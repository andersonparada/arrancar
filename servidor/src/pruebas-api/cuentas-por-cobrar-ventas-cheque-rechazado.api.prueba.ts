/**
 * CXC-5 con VCJ-8: el dinero de un cheque rechazado nunca entró. Al anular la venta no se devuelve ni pierde vigencia,
 * un anticipo rechazado no cuenta al entregar el pedido, y cada cheque de un pago se rechaza por separado.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { crearCuentaBancaria, saldoDe } from './soporte/escenarios-de-bancos.js';
import { autorizarVenta, P, VENTAS, ventaDe } from './ventas-y-cobros.soporte.js';
import {
  abrirTurno,
  anular,
  auditoria,
  cerrarTurno,
  deCien,
  eventos,
  funciones,
  nuevoCliente,
  pedidoCon,
  prepararVcj8,
  vender,
  type EscenarioVcj8,
} from './ventas-vcj8.soporte.js';

const RUTA = `/api/${P}`;
const entorno = usarEntornoApi();
let e: EscenarioVcj8;
let cuentaBancariaId: string;

beforeAll(async () => {
  e = await prepararVcj8(entorno, 'ChequeDeVenta', ['terceros', 'cuentas-por-cobrar', 'bancos']);
  cuentaBancariaId = await crearCuentaBancaria(e.dueno, 'Cuenta de cheques');
});

const efectivo = (monto: string) => ({ medioId: e.medios.efectivo, monto });
const cheque = (monto: string, referencia = '8812') => ({
  ...{ medioId: e.medios.cheque, monto },
  ...{ referencia, bancoDelCheque: 'Industrial' },
});

/** Los recibos de una venta, en el orden de sus montos. */
async function recibosDe(ventaId: string) {
  const filas = await comoPropietario<{ id: string; monto: string; estado: string }>(
    'select id, monto, estado from cuentas_por_cobrar.cobros where venta_id = $1 order by monto',
    [ventaId],
  );
  return filas;
}

const reciboDe = async (ventaId: string, monto: string) =>
  (await recibosDe(ventaId)).find((recibo) => recibo.monto === monto)!.id;

async function rechazar(cobroId: string, debito: object = { cuentaBancariaId }): Promise<void> {
  const respuesta = await e.dueno.post(`${RUTA}/cobros/${cobroId}/rechazar`, {
    ...{ motivo: 'Sin fondos', yaSalioDeLaCaja: true, ...debito },
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
}

/** Q100.00: Q30.00 en efectivo, Q40.00 con un cheque que rebota y Q30.00 fiados. */
async function mixtaConChequeRechazado(nombre: string) {
  const clienteId = await nuevoCliente(e, nombre);
  const venta = await vender(
    e,
    deCien(e, '', { clienteId, condicion: 'mixto', pagos: [efectivo('30.00'), cheque('40.00')] }),
  );
  await rechazar(await reciboDe(venta.id, '40.00'));
  return { clienteId, venta };
}

const deudaDe = async (clienteId: string) =>
  (await e.dueno.get(`${RUTA}/pagos/clientes/${clienteId}/cargos`)).cuerpo.saldo as string;

/** Los pagos de la venta, ordenados por monto (los de una misma transacción no tienen orden propio). */
async function pagosDe(ventaId: string) {
  const { pagos } = (await e.dueno.get(`${VENTAS}/${ventaId}`)).cuerpo;
  return (pagos as Array<{ monto: string; vigente: boolean; chequeRechazado: boolean }>)
    .map(({ monto, vigente, chequeRechazado }) => ({ monto, vigente, chequeRechazado }))
    .sort((uno, otro) => Number(uno.monto) - Number(otro.monto));
}

const cargoDe = async (ventaId: string) =>
  (
    await comoPropietario<{ id: string; estado: string }>(
      'select id, estado from cuentas_por_cobrar.documentos where venta_id = $1',
      [ventaId],
    )
  )[0];

const devuelto = (ventaId: string) =>
  comoPropietario<{ monto: string }>(
    `select m.monto from cuentas_por_cobrar.movimientos_de_caja m
     join cuentas_por_cobrar.pagos_de_venta p on p.id = m.pago_de_venta_id where p.venta_id = $1`,
    [ventaId],
  );

describe('anular una venta con un cheque rechazado, con su turno abierto', () => {
  it('el cheque sigue como estaba, el efectivo deja de contar y el cargo que quedó debiendo se anula', async () => {
    const { clienteId, venta } = await mixtaConChequeRechazado('Turno Abierto');
    expect(await deudaDe(clienteId)).toBe('70.00');

    const anulada = await anular(e, venta);

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect(await pagosDe(venta.id)).toEqual([
      { monto: '30.00', vigente: false, chequeRechazado: false },
      { monto: '40.00', vigente: true, chequeRechazado: true },
    ]);
    expect((await cargoDe(venta.id))!.estado).toBe('anulado');
    expect(await deudaDe(clienteId)).toBe('0.00');
    expect((await recibosDe(venta.id)).map((recibo) => recibo.estado)).toEqual(['anulado', 'rechazado']);
    const [evento] = await eventos('venta_anulada', 'ventaId', venta.id);
    expect(evento).toMatchObject({ recibosAnulados: [await reciboDe(venta.id, '30.00')], pagosSinRecibo: [] });
    const rastro = (await auditoria(venta.id)).find(({ accion }) => accion === 'anular')!;
    expect(rastro.anterior.pagos).toContainEqual(expect.objectContaining({ monto: '40.00', chequeRechazado: true }));
  });
});

describe('dos cheques en la misma venta', () => {
  it('se rechazan por separado, cada uno con su débito', async () => {
    const clienteId = await nuevoCliente(e, 'Dos Cheques');
    const pagos = [cheque('40.00', '111'), cheque('35.00', '222')];
    const venta = await vender(e, deCien(e, '', { clienteId, condicion: 'mixto', pagos }));
    const antes = Number(await saldoDe(e.dueno, cuentaBancariaId));
    const primero = await reciboDe(venta.id, '40.00');

    const previo = await e.dueno.get(`${RUTA}/cobros/${primero}/rechazo`);
    await rechazar(primero);

    expect(previo.cuerpo.recibos).toBe(1);
    expect((await recibosDe(venta.id)).map((recibo) => recibo.estado)).toEqual(['vigente', 'rechazado']);
    expect(Number(await saldoDe(e.dueno, cuentaBancariaId))).toBe(antes - 40);
    await rechazar(await reciboDe(venta.id, '35.00'));
    expect(Number(await saldoDe(e.dueno, cuentaBancariaId))).toBe(antes - 75);
    expect(await deudaDe(clienteId)).toBe('100.00');
  });
});

/** Un pedido de contado de Q100.00 con Q40.00 de anticipo en cheque. */
async function pedidoConCheque(nombre: string) {
  const clienteId = await nuevoCliente(e, nombre);
  const pedido = await vender(e, deCien(e, '', pedidoCon(clienteId, { pagos: [cheque('40.00')] })));
  return { clienteId, pedido, cobroId: await reciboDe(pedido.id, '40.00') };
}

const entregar = (ventaId: string, monto: string) =>
  e.dueno.post(`${VENTAS}/${ventaId}/entregar`, { pagos: [efectivo(monto)] });

describe('el anticipo de un pedido pagado con cheque', () => {
  it('rechazado antes de entregar, no cuenta: se cobra el total y no se aplica', async () => {
    const { pedido, cobroId } = await pedidoConCheque('Antes De Entregar');
    await rechazar(cobroId);

    const lista = (await e.dueno.get(`${RUTA}/mostrador/pedidos`)).cuerpo as { id: string; anticipado: string }[];
    expect(lista.find(({ id }) => id === pedido.id)!.anticipado).toBe('0.00');
    expect(await pagosDe(pedido.id)).toEqual([{ monto: '40.00', vigente: true, chequeRechazado: true }]);
    expect((await entregar(pedido.id, '60.00')).cuerpo.error.codigo).toBe('pago_no_cuadra');
    const entregada = await entregar(pedido.id, '100.00');

    expect(entregada.estado, JSON.stringify(entregada.cuerpo)).toBe(200);
    expect(await cargoDe(pedido.id)).toBeUndefined();
    const [evento] = await eventos('venta_entregada', 'ventaId', pedido.id);
    expect(evento).toMatchObject({ anticiposAplicados: [] });
    expect(await eventos('saldo_a_favor_aplicado', 'cobroId', cobroId)).toEqual([]);
  });

  it('al entregar publica lo aplicado y, si rebota después, esa aplicación vuelve en su propio evento', async () => {
    const { clienteId, pedido, cobroId } = await pedidoConCheque('Rebota Luego');
    expect((await entregar(pedido.id, '60.00')).estado).toBe(200);
    const cargoId = (await cargoDe(pedido.id))!.id;
    const aplicado = { cobroId, clienteId, cargoId, montoCentavos: 4_000, fecha: HOY, cruceId: null };
    expect(await eventos('saldo_a_favor_aplicado', 'cobroId', cobroId)).toEqual([expect.objectContaining(aplicado)]);

    await rechazar(cobroId);

    expect(await eventos('saldo_a_favor_desaplicado', 'cobroId', cobroId)).toEqual([expect.objectContaining(aplicado)]);
    const [rechazo] = await eventos('cobro_rechazado', 'cobroId', cobroId);
    expect(rechazo).toMatchObject({ aplicaciones: [], saldoAFavorCentavos: 4_000, ventaId: pedido.id });
    expect(await deudaDe(clienteId)).toBe('40.00');
  });
});

describe('anular con el turno del cheque ya cerrado', () => {
  it('solo se devuelve el efectivo: el cheque no se pide, no sale de la caja ni pierde vigencia', async () => {
    const { venta } = await mixtaConChequeRechazado('Turno Cerrado');
    await cerrarTurno(e.turnoId);
    await abrirTurno(e, '200.00');

    const datos = (await e.dueno.get(`${VENTAS}/${venta.id}/anulacion`)).cuerpo;
    const anulada = await anular(e, venta);

    expect(datos).toMatchObject({ devuelveCheque: false, pideReferencia: false, necesitaTurno: true });
    expect(datos.pagos).toEqual([expect.objectContaining({ monto: '30.00', destino: 'se_devuelve' })]);
    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect(await devuelto(venta.id)).toEqual([{ monto: '30.00' }]);
    expect((await cargoDe(venta.id))!.estado).toBe('anulado');
    expect((await pagosDe(venta.id))[1]).toEqual({ monto: '40.00', vigente: true, chequeRechazado: true });
  });
});

describe('en la venta directa, donde el recibo no apunta a su pago', () => {
  it('reconoce el cheque rechazado por su número y banco, y devuelve solo lo demás', async () => {
    await funciones(e.cuenta.empresaId, { caja: false });
    await comoPropietario(`delete from core.cuenta_modulos where cuenta_id = $1 and modulo_clave = 'bancos'`, [
      e.cuenta.cuentaId,
    ]);
    const clienteId = await nuevoCliente(e, 'Directa Con Cheques');
    const pagos = [cheque('40.00', 'A-77'), cheque('35.00', 'B-88')];
    const solicitud = ventaDe(e, deCien(e, '', { clienteId, condicion: 'mixto', pagos, cajaId: e.cajaDirectaId }));
    const autorizacionDeCobroDirectoId = await autorizarVenta(e, {
      ...{ accion: 'cobro_directo_sobre_tope', cajaId: e.cajaDirectaId },
      ...{ referencia: solicitud.claveDeIdempotencia, montoEnCentavos: 7_500, solicita: e.dueno },
    });
    const venta = await e.dueno.post(VENTAS, { ...solicitud, autorizacionDeCobroDirectoId });
    expect(venta.estado, JSON.stringify(venta.cuerpo)).toBe(201);
    await rechazar(await reciboDe(venta.cuerpo.id, '40.00'), {});

    const anulada = await anular(e, venta.cuerpo, {
      cambios: { devolucion: { referencia: 'NB-1', recibio: 'Don Chepe' } },
      cajaId: e.cajaDirectaId,
    });

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect(await pagosDe(venta.cuerpo.id)).toEqual([
      { monto: '35.00', vigente: false, chequeRechazado: false },
      { monto: '40.00', vigente: true, chequeRechazado: true },
    ]);
  });
});
