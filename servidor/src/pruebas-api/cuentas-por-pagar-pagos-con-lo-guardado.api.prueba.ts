/**
 * CXC-DG-G (§30 y §30.1): pagar una compra con el dinero cobrado sin caja es un solo acto en Cuentas por pagar. Si no
 * se puede sacar, no queda nada.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { rechazoDe } from './soporte/como-aplicacion.js';
import { consultar } from './soporte/escenario-de-documentos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { guardadoAl, viajarA } from './soporte/escenario-de-dinero-guardado.js';
import {
  cobrarDeContado,
  PAGAR_CON_LO_GUARDADO,
  pagosYSalidas,
  pedidoDePago,
  prepararPagoConLoGuardado,
  type EscenarioDePagoConLoGuardado,
} from './soporte/escenario-de-pago-con-lo-guardado.js';
import { P } from './ventas-y-cobros.soporte.js';

const HOY = '2026-12-10';
const SALIDAS = `/api/${P}/salidas-de-valores`;
const PERMISOS = [
  'cuentas-por-pagar.pagos.pagar-en-efectivo',
  'cuentas-por-cobrar.salidas-de-valores.crear',
  'cuentas-por-pagar.pagos.ver',
];
const entorno = usarEntornoApi();
let e: EscenarioDePagoConLoGuardado;

const efectivo = async (fecha = HOY) => (await guardadoAl(e, fecha)).efectivo;
const cuantos = () => pagosYSalidas(e.cuenta.empresaId);
const pagar = (cuerpo: Record<string, unknown>, cliente: ClienteApi = e.dueno) =>
  cliente.post(PAGAR_CON_LO_GUARDADO, cuerpo);

async function pagado(cuerpo: Record<string, unknown>) {
  const respuesta = await pagar(cuerpo);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo;
}

async function rechazado(cuerpo: Record<string, unknown>, codigo: string, cliente?: ClienteApi) {
  const antes = await cuantos();
  const respuesta = await pagar(cuerpo, cliente);
  expect(respuesta.cuerpo.error?.codigo, JSON.stringify(respuesta.cuerpo)).toBe(codigo);
  expect(await cuantos()).toEqual(antes);
  return respuesta.cuerpo.error;
}

/** Deja exactamente ese efectivo guardado, sacando lo que sobra o vendiendo lo que falta. */
async function dejarGuardado(monto: number) {
  const hay = Number(await efectivo());
  if (hay < monto) await cobrarDeContado(e, monto - hay);
  if (hay > monto) {
    const salida = { destino: 'otro', entregadoA: 'Ana', motivo: 'Cuadrar', efectivo: (hay - monto).toFixed(2) };
    expect((await e.dueno.post(SALIDAS, salida)).estado).toBe(201);
  }
}

/**
 * Deja a quien autoriza con esos permisos y nada más: ya tiene la sesión iniciada, y el límite de inicios de sesión por
 * minuto no deja crear otro usuario en este escenario.
 */
async function compradorCon(permisos: string[]): Promise<ClienteApi> {
  const roles = await consultar<{ id: string; nombre: string }>(
    `select r.id, r.nombre from core.roles r join core.usuario_roles u on u.rol_id = r.id where u.usuario_id = $1`,
    [e.autoriza.id],
  );
  for (const { id, nombre } of roles) {
    const cambio = await e.dueno.put(`/api/roles/${id}`, { nombre, permisos });
    expect(cambio.estado, JSON.stringify(cambio.cuerpo)).toBeLessThan(300);
  }
  return e.autoriza.cliente;
}

beforeAll(async () => {
  e = await prepararPagoConLoGuardado(entorno, { nombre: 'PagoGuardado', desde: '2026-12-01' });
  await viajarA('2026-12-05', [e.dueno, e.autoriza.cliente]);
  await cobrarDeContado(e, 10_000);
  await viajarA(HOY, [e.dueno, e.autoriza.cliente]);
});

afterAll(() => {
  vi.useRealTimers();
});

describe('pagar con el dinero guardado', () => {
  it('guarda el pago y su salida, sin Bancos, y repetir la clave devuelve el mismo', async () => {
    const factura = await e.factura('3360.00');
    const pedido = pedidoDePago(factura, '3360.00', { recibidoPor: 'Don Chus' });

    const [uno, dos] = await Promise.all([pagar(pedido), pagar(pedido)]);
    const despues = await pagado(pedido);

    expect([uno.estado, dos.estado]).toEqual([201, 201]);
    expect(uno.cuerpo).toMatchObject({ forma: 'efectivo', delDineroGuardado: true, retiroId: null, movimiento: null });
    expect([dos.cuerpo.id, despues.id]).toEqual([uno.cuerpo.id, uno.cuerpo.id]);
    expect(await efectivo()).toBe('6640.00');
    expect(await cuantos()).toEqual({ pagos: 1, salidas: 1 });
    const salida = (await e.dueno.get(SALIDAS)).cuerpo.filas[0];
    expect(salida).toMatchObject({ destino: 'proveedor', efectivo: '3360.00', pagoDeProveedorId: uno.cuerpo.id });
    expect(salida.motivo).toBeNull();
    await rechazado({ ...pedido, referencia: 'otra' }, 'clave_de_idempotencia_reutilizada');
    const otraFactura = await e.factura('100.00');
    const conLaMisma = pedidoDePago(otraFactura, '100.00', { claveDeIdempotencia: pedido.claveDeIdempotencia });
    await rechazado(conLaMisma, 'clave_de_idempotencia_reutilizada');
  });

  it('si no alcanza no queda nada, no dice cuánto hay y responde igual con otro dato inválido', async () => {
    await dejarGuardado(3000);
    const factura = await e.factura('3360.00');

    const error = await rechazado(pedidoDePago(factura, '3360.00'), 'efectivo_guardado_insuficiente');
    expect(JSON.stringify(error)).not.toMatch(/3[,]?000/);
    const atrasado = { fecha: '2026-12-09' };
    await rechazado(pedidoDePago(factura, '3360.00', atrasado), 'salida_de_valores_invalida');
    await rechazado(pedidoDePago(factura, '10.00', atrasado), 'salida_de_valores_invalida');
  });

  it('admite abonos hasta el saldo y la fecha anterior lleva motivo', async () => {
    await dejarGuardado(5000);
    const factura = await e.factura('3360.00');

    await pagado(pedidoDePago(factura, '1000.00', { fecha: '2026-12-09', motivo: 'Se le dio ayer' }));
    expect((await e.dueno.get(SALIDAS)).cuerpo.filas).toContainEqual(
      expect.objectContaining({ fecha: '2026-12-09', motivo: 'Pago a proveedor: Se le dio ayer' }),
    );
    await rechazado(pedidoDePago(factura, '2360.01'), 'pago_mayor_que_el_saldo');
    await pagado(pedidoDePago(factura, '2360.00'));
    expect(await efectivo()).toBe('1640.00');
    await rechazado(pedidoDePago(factura, '1.00'), 'pago_mayor_que_el_saldo');
  });

  it('de dos pagos a la vez que no caben juntos entra uno solo', async () => {
    await dejarGuardado(1000);
    const [una, otra] = [await e.factura('600.00'), await e.factura('600.00')];
    const antes = await cuantos();

    const respuestas = await Promise.all([pagar(pedidoDePago(una, '600.00')), pagar(pedidoDePago(otra, '600.00'))]);

    expect(respuestas.map(({ estado }) => estado).sort()).toEqual([201, 422]);
    expect(await cuantos()).toEqual({ pagos: antes.pagos + 1, salidas: antes.salidas + 1 });
    expect(await efectivo()).toBe('400.00');
  });

  it('pide los dos permisos, y el umbral la excepción aunque venga el motivo', async () => {
    await dejarGuardado(40_000);
    const factura = await e.factura('35000.00');
    const abono = pedidoDePago(factura, '1000.00');
    const comprador = await compradorCon(['cuentas-por-pagar.pagos.pagar-en-efectivo']);
    await rechazado(abono, 'sin_permiso', comprador);
    await compradorCon(PERMISOS);
    await rechazado(abono, 'efectivo_sobre_el_umbral', comprador);
    await rechazado({ ...abono, motivoSinBancarizar: 'Porque sí' }, 'sin_permiso', comprador);
    const error = await rechazado(abono, 'motivo_sin_bancarizar_obligatorio');
    expect(error.detalles.campo).toBe('motivoSinBancarizar');
    const conMotivo = { ...abono, motivoSinBancarizar: 'El proveedor no tiene cuenta' };
    expect(await pagado(conMotivo)).toMatchObject({ motivoSinBancarizar: 'El proveedor no tiene cuenta' });
  });

  it('no paga lo de otro proveedor, lo que no está en contraseña ni antes de la emisión', async () => {
    const factura = await e.factura('500.00', { emitida: '2026-12-08' });
    const otra = await e.factura('500.00');

    await rechazado({ ...pedidoDePago(factura, '500.00'), proveedorId: otra.proveedorId }, 'cargo_no_disponible');
    const anterior = pedidoDePago(factura, '500.00', { fecha: '2026-12-07', motivo: 'Antes' });
    await rechazado(anterior, 'fecha_de_pago_invalida');
    await rechazado(pedidoDePago(factura, '500.00', { diferencias: [] }), 'validacion');
    await rechazado(pedidoDePago(factura, '500.00', { observaciones: 'a\u0000b' }), 'validacion');
  });

  it('la salida queda ligada a su pago: ni la aplicación la cambia ni se crea o anula desde «Dinero guardado»', async () => {
    const [salida] = await consultar<{ id: string }>(
      `select id from cuentas_por_cobrar.salidas_de_valores where empresa_id = $1 and destino = 'proveedor' limit 1`,
      [e.cuenta.empresaId],
    );
    const cambio = 'update cuentas_por_cobrar.salidas_de_valores set pago_de_proveedor_id = null where id = $1';
    expect(await rechazoDe({}, cambio, { parametros: [salida!.id] })).toMatchObject({ codigo: '42501' });
    const ajeno = `update cuentas_por_cobrar.salidas_de_valores set empresa_id = gen_random_uuid() where id = $1`;
    expect(await rechazoDe({}, ajeno, { parametros: [salida!.id], comoDueno: true })).toMatchObject({
      codigo: '23503',
    });

    const anulada = await e.dueno.post(`${SALIDAS}/${salida!.id}/anular`, { motivo: 'Error' });
    expect(anulada.cuerpo.error.codigo).toBe('salida_de_proveedor');
    const creada = { destino: 'proveedor', entregadoA: 'Ana', motivo: 'x', efectivo: '1.00' };
    expect((await e.dueno.post(SALIDAS, creada)).estado).toBe(400);
  });
});
