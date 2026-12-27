import { expect } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { CONTRASENA_DE_PRUEBA } from './soporte/escenarios.js';
import { darPermiso, type EscenarioConDescarga } from './ventas-con-descarga.soporte.js';
import { funciones } from './ventas-vcj8.soporte.js';
import { AUTORIZACIONES, autorizarVenta, P, VENTAS, type EscenarioDeVentas } from './ventas-y-cobros.soporte.js';

export const devolucionesDe = (ventaId: string) => `${VENTAS}/${ventaId}/devoluciones`;

/** Con cartera y crédito, y quien vende y quien autoriza con el permiso de devolver. */
export async function permitirDevolver(e: EscenarioConDescarga): Promise<void> {
  await funciones(e.cuenta.empresaId, { cartera: true, credito: true });
  for (const usuarioId of [e.vendedorId, e.encargadoId]) {
    await darPermiso(e, usuarioId, `${P}.ventas.devolver`);
    await darPermiso(e, usuarioId, `${P}.ventas.anular-devolucion`);
  }
}

export const pedidoDeDevolucion = (lineas: unknown[], cambios: Record<string, unknown> = {}) => ({
  claveDeIdempotencia: crypto.randomUUID(),
  lineas,
  motivo: 'El cliente la trajo de vuelta',
  ...cambios,
});

/** La nota que se anota al devolver de una venta con factura. */
export const nota = (total: string, cambios: Record<string, unknown> = {}) => ({
  tipoDte: 'NCRE',
  serie: 'NC',
  numero: String(Math.floor(Math.random() * 1_000_000_000)),
  autorizacion: crypto.randomUUID(),
  fechaDeEmision: HOY,
  total,
  ...cambios,
});

/** La encargada autoriza lo que se va a devolver: el servidor calcula la huella y el monto. */
export async function autorizarDevolucion(
  e: EscenarioDeVentas,
  ventaId: string,
  { pedido, quien = e.vendedor }: { pedido: Record<string, unknown>; quien?: ClienteApi },
) {
  const respuesta = await quien.post(AUTORIZACIONES, {
    cajaId: e.cajaId,
    accion: 'devolver_venta',
    usuario: e.usuarioDelEncargado,
    contrasena: CONTRASENA_DE_PRUEBA,
    monto: null,
    devolucionDeVenta: { ...pedido, ventaId },
  });
  expect(respuesta.cuerpo.autorizacionId, JSON.stringify(respuesta.cuerpo)).toBeDefined();
  return respuesta.cuerpo.autorizacionId as string;
}

export async function devolver(
  e: EscenarioDeVentas,
  ventaId: string,
  { quien = e.vendedor, ...pedido }: Record<string, unknown> & { quien?: ClienteApi },
) {
  const autorizacionId = await autorizarDevolucion(e, ventaId, { pedido, quien });
  return quien.post(devolucionesDe(ventaId), { ...pedido, autorizacionId });
}

/** La encargada autoriza y quien sea anula la devolución. */
export async function anularDevolucion(
  e: EscenarioDeVentas,
  devolucion: { id: string; total: string },
  { quien = e.vendedor, ...cambios }: { quien?: ClienteApi; causa?: string; fechaDeAnulacionSat?: string } = {},
) {
  const autorizacionId = await autorizarVenta(e, {
    ...{ accion: 'anular_devolucion_de_venta', referencia: devolucion.id, solicita: quien },
    ...{ montoEnCentavos: Math.round(Number(devolucion.total) * 100), causa: cambios.causa ?? null },
  });
  return quien.post(`/api/${P}/devoluciones-de-venta/${devolucion.id}/anular`, {
    ...{ motivo: 'No se la llevó de vuelta', autorizacionId },
    ...cambios,
  });
}
