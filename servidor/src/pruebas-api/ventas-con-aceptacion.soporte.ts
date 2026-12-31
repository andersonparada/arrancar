/** Lo común de las pruebas con la factura que la SAT rechaza (FEL-C13). */
import { expect } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import type { MotorDePrueba } from './facturacion-fel-motor.soporte.js';
import { trabajar } from './ventas-anular-certificada.soporte.js';
import { venderCertificada, type EscenarioConCertificador } from './ventas-con-certificador.soporte.js';
import { VENTAS } from './ventas-y-cobros.soporte.js';

export interface VentaCertificadaEnLaSat {
  ventaId: string;
  id: string;
  autorizacion: string;
  serie: string;
  numero: string;
}

export async function venderYCertificar(
  e: EscenarioConCertificador,
  motor: MotorDePrueba,
  cambios: Record<string, unknown> = {},
): Promise<VentaCertificadaEnLaSat> {
  const respuesta = await venderCertificada(e, { clienteId: e.clienteId, ...cambios });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  await trabajar(motor);
  return { ventaId: respuesta.cuerpo.id, ...(await certificadaDe(respuesta.cuerpo.id)) };
}

/** La última factura certificada de la venta. */
export async function certificadaDe(ventaId: string): Promise<Omit<VentaCertificadaEnLaSat, 'ventaId'>> {
  const [fila] = await comoPropietario<Omit<VentaCertificadaEnLaSat, 'ventaId'>>(
    `select id, autorizacion, serie, numero from facturacion_fel.solicitudes
      where documento_dueno_id = $1 and estado = 'certificada' order by creado_en desc limit 1`,
    [ventaId],
  );
  return fila!;
}

export async function rechazarEnLaSat(e: EscenarioConCertificador, solicitudId: string): Promise<void> {
  const respuesta = await e.dueno.post(`/api/facturacion-fel/solicitudes/${solicitudId}/aceptacion`, {
    ...{ aceptacion: 'rechazada', motivo: 'El establecimiento no estaba activo' },
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(204);
}

export const sustituirFactura = (e: EscenarioConCertificador, ventaId: string) =>
  e.dueno.post(`${VENTAS}/${ventaId}/sustituir-factura`, {});
