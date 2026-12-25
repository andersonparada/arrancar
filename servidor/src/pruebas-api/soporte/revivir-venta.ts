import { comoPropietario } from './consultas-de-propietario.js';

const DISPARADOR = 'venta_anulada_no_revive';
const disparador = (accion: 'enable' | 'disable') =>
  comoPropietario(`alter table cuentas_por_cobrar.ventas ${accion} trigger ${DISPARADOR}`, []);

/**
 * Solo para reusar una venta entre pruebas de reportes: la base no deja que una anulada vuelva a estar vigente, así que
 * el dueño quita el disparador mientras la devuelve a como estaba. Cada corrida de Vitest tiene su propia base.
 */
export async function revivirVenta(ventaId: string): Promise<void> {
  await disparador('disable');
  try {
    await comoPropietario(
      `update cuentas_por_cobrar.ventas set estado = 'vigente', anulado_en = null, fecha_de_anulacion = null,
         anulado_por = null, motivo_de_anulacion = null, destino_de_la_mercaderia = null, causa_del_destino = null
       where id = $1`,
      [ventaId],
    );
  } finally {
    await disparador('enable');
  }
}
