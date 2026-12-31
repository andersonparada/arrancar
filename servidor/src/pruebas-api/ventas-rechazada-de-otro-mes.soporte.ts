/** Una factura certificada el mes pasado y rechazada hoy por la SAT (FEL-C18A). */
import type { MotorDePrueba } from './facturacion-fel-motor.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { primerDiaDelMes } from './soporte/escenario-de-documentos.js';
import { rechazarEnLaSat, venderYCertificar, type VentaCertificadaEnLaSat } from './ventas-con-aceptacion.soporte.js';
import type { EscenarioConCertificador } from './ventas-con-certificador.soporte.js';

export const MES_ANTERIOR = primerDiaDelMes(-1);

/** Como si la venta se hubiera entregado y facturado el mes pasado (sin los disparadores que protegen esas fechas). */
export async function atrasarUnMes(ventaId: string): Promise<void> {
  const certificacion = `select certificacion_id from cuentas_por_cobrar.ventas where id = '${ventaId}'`;
  await comoPropietario(
    `set session_replication_role = replica;
     update libro_de_ventas.documentos set fecha_emision = '${MES_ANTERIOR}', periodo = '${MES_ANTERIOR}' where id =
       (select documento_de_libro_id from cuentas_por_cobrar.certificaciones_fel where id = (${certificacion}));
     update cuentas_por_cobrar.certificaciones_fel set fecha_de_emision = '${MES_ANTERIOR}',
       emitido_en = '${MES_ANTERIOR}T12:00:00-06:00', certificado_en = '${MES_ANTERIOR}T12:00:00-06:00' where id = (${certificacion});
     update cuentas_por_cobrar.ventas set fecha = '${MES_ANTERIOR}', fecha_de_entrega = '${MES_ANTERIOR}' where id = '${ventaId}';`,
    [],
  );
}

export async function rechazadaDelMesPasado(
  e: EscenarioConCertificador,
  motor: MotorDePrueba,
  cambios: Record<string, unknown> = {},
): Promise<VentaCertificadaEnLaSat> {
  const venta = await venderYCertificar(e, motor, cambios);
  await atrasarUnMes(venta.ventaId);
  await rechazarEnLaSat(e, venta.id);
  return venta;
}
