/**
 * El escenario de las cifras de CXC-DG (apartado 12): una empresa que vende de contado y cobra sin caja, con otra persona
 * que autoriza. El reloj es de mentira (solo `Date`) para recorrer diciembre y enero en orden.
 */
import { expect, vi } from 'vitest';
import { CONTRASENA_DE_PRUEBA } from './escenarios.js';
import type { ClienteApi } from './cliente-api.js';
import type { EntornoApi } from './entorno-api.js';
import { AUTORIZACIONES, fijarTopeDeCobroDirecto, P, VENTAS, ventaDe } from '../ventas-y-cobros.soporte.js';
import {
  crearPersona,
  darCaja,
  funciones,
  nuevoCliente,
  partesDeLaVenta,
  prepararVcj8,
  type EscenarioVcj8,
} from '../ventas-vcj8.soporte.js';

export const DEPOSITOS = `/api/${P}/depositos-de-efectivo`;
export const COBROS = `/api/${P}/cobros`;
const REPORTES = `/api/${P}/reportes`;

export interface EscenarioDeGuardado extends EscenarioVcj8 {
  clienteId: string;
  autoriza: { cliente: ClienteApi; id: string; usuario: string };
}

const DIA = 86_400_000;
const mediodia = (fecha: string) => Date.parse(`${fecha}T18:00:00Z`);

/** Pone el reloj en una fecha; hacia adelante va en pasos, con una petición en medio, para renovar las sesiones. */
export async function viajarA(fecha: string, clientes: ClienteApi[] = []): Promise<void> {
  const destino = mediodia(fecha);
  let ahora = Math.min(Date.now(), destino);
  do {
    ahora = Math.min(destino, ahora + 10 * DIA);
    vi.setSystemTime(ahora);
    for (const cliente of clientes) await cliente.get('/api/sesion');
  } while (ahora < destino);
}

export interface PedidoDeEscenario {
  nombre: string;
  modulos: string[];
  desde: string;
}

export async function prepararGuardado(
  entorno: EntornoApi,
  { nombre, modulos, desde }: PedidoDeEscenario,
): Promise<EscenarioDeGuardado> {
  vi.useFakeTimers({ toFake: ['Date'], now: mediodia(desde) });
  const e = await prepararVcj8(entorno, nombre, modulos);
  await funciones(e.cuenta.empresaId, { caja: false });
  await fijarTopeDeCobroDirecto(entorno, e.cuenta.empresaId, 100_000);
  const autoriza = await crearPersona(entorno, e, {
    nombres: 'Berta',
    permisos: [
      'ventas.anular',
      'ventas.anular-turno-cerrado',
      'cajas.ver',
      'cobros.directo',
      'cobros.ver',
      'cobros.depositar-efectivo',
      'cobros.anular-deposito-de-efectivo',
      'devoluciones.crear',
    ],
  });
  await darCaja(entorno, e, { usuarioId: autoriza.id, cajaIds: [e.cajaDirectaId] });
  return { ...e, usuarioDelEncargado: autoriza.usuario, autoriza, clienteId: await nuevoCliente(e, 'Cliente') };
}

/** Una venta de contado sin caja: cortes de Q50.00, pagados con el medio dado. */
export async function contado(e: EscenarioDeGuardado, monto: number, pago: Record<string, unknown> = {}) {
  const respuesta = await e.dueno.post(
    VENTAS,
    ventaDe(e, {
      cajaId: e.cajaDirectaId,
      lineas: [{ productoId: e.productos.corte, cantidad: String(monto / 50) }],
      pagos: [{ medioId: e.medios.efectivo, monto: monto.toFixed(2), ...pago }],
    }),
  );
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo as { id: string; total: string };
}

export async function reciboDirecto(e: EscenarioDeGuardado, monto: string, cambios: Record<string, unknown> = {}) {
  const respuesta = await e.dueno.post(COBROS, {
    ...{ clienteId: e.clienteId, forma: 'directo', medio: 'efectivo', monto },
    ...{ anticipo: { naturaleza: 'bien' }, claseDelSaldoAFavor: 'pago_de_control', ...cambios },
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.id as string;
}

export interface Regreso {
  venta: { id: string; total: string };
  devueltoCon: string;
}

/** Anula una venta sin caja diciendo con qué se regresó; autoriza la otra persona. */
export async function anularSinCaja(e: EscenarioDeGuardado, { venta, devueltoCon }: Regreso): Promise<void> {
  const porOtroMedio = !['efectivo', 'mismo_cheque', 'no_se_cobro'].includes(devueltoCon);
  const referencia = porOtroMedio ? { referencia: 'D-1' } : { referencia: undefined };
  const partes = await partesDeLaVenta(venta.id, { devueltoCon, ...referencia });
  const devolucion = { recibio: devueltoCon === 'no_se_cobro' ? null : 'Cliente', partes };
  const motivo = 'Error de registro';
  const autorizacion = await e.dueno.post(AUTORIZACIONES, {
    ...{ cajaId: e.cajaDirectaId, accion: 'anular_venta' },
    ...{ usuario: e.autoriza.usuario, contrasena: CONTRASENA_DE_PRUEBA },
    anulacionDeVenta: { ventaId: venta.id, motivo, mercaderia: null, devolucion },
  });
  expect(autorizacion.estado, JSON.stringify(autorizacion.cuerpo)).toBe(201);
  const { autorizacionId } = autorizacion.cuerpo;
  const respuesta = await e.dueno.post(`${VENTAS}/${venta.id}/anular`, { motivo, autorizacionId, devolucion });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
}

export async function autorizarCorreccion(e: EscenarioDeGuardado, correccionDeDeposito: Record<string, unknown>) {
  const respuesta = await e.dueno.post(AUTORIZACIONES, {
    ...{ cajaId: e.cajaDirectaId, accion: 'corregir_deposito', usuario: e.autoriza.usuario },
    ...{ contrasena: CONTRASENA_DE_PRUEBA, correccionDeDeposito },
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.autorizacionId as string;
}

export async function reporte(e: EscenarioDeGuardado, desde: string, hasta: string) {
  const respuesta = await e.dueno.get(`${REPORTES}/cobrado-sin-caja-ni-banco?desde=${desde}&hasta=${hasta}`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo;
}

export const guardadoAl = async (e: EscenarioDeGuardado, fecha: string) =>
  (await reporte(e, fecha, fecha)).dineroGuardado.saldoFinal as { efectivo: string; cheques: string };

export async function sinDepositar(e: EscenarioDeGuardado) {
  const respuesta = await e.dueno.get(`${REPORTES}/efectivo-sin-depositar`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo;
}
