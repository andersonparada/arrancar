import { expect } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { CONTRASENA_DE_PRUEBA } from './soporte/escenarios.js';
import { darPermiso, type EscenarioConDescarga } from './ventas-con-descarga.soporte.js';
import { funciones } from './ventas-vcj8.soporte.js';
import { AUTORIZACIONES, P, VENTAS } from './ventas-y-cobros.soporte.js';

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

/** La encargada autoriza lo que se va a devolver: el servidor calcula la huella y el monto. */
export async function autorizarDevolucion(
  e: EscenarioConDescarga,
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

export async function devolver(e: EscenarioConDescarga, ventaId: string, pedido: Record<string, unknown>) {
  const autorizacionId = await autorizarDevolucion(e, ventaId, { pedido });
  return e.vendedor.post(devolucionesDe(ventaId), { ...pedido, autorizacionId });
}
