import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';

/** Las mismas condiciones por las que Planilla rechaza en el aviso anular un movimiento que ella generó. */
const respaldaAlgoEnPie = sql`exists (select 1 from planilla.pagos p
          where p.movimiento_id = pedido.id and p.estado = 'vigente')
   or exists (select 1 from planilla.retiros_de_efectivo r
          where (r.movimiento_id = pedido.id or r.movimiento_de_deposito_id = pedido.id) and r.estado <> 'anulado')
   or exists (select 1 from planilla.descuentos_del_movimiento(pedido.id) d where d.estado <> 'anulado')
   or planilla.respalda_abono_o_reintegro(pedido.id)
   or exists (select 1 from planilla.declaraciones_de_igss i
          where i.pago_movimiento_id = pedido.id and i.estado = 'pagada')
   or exists (select 1 from planilla.pagos_de_isr_retenido s
          where s.movimiento_id = pedido.id and s.estado = 'vigente')`;

/**
 * De esos movimientos que generó Planilla, los que respaldan un documento en pie, en una sola consulta (la transacción
 * limita a la empresa; descuentos, abonos y reintegros se leen con sus funciones, sin el alcance de quien mira).
 */
export async function movimientosDePlanillaEnPie(movimientoIds: readonly string[]): Promise<string[]> {
  if (movimientoIds.length === 0) return [];
  const { rows } = await transaccionEnCurso().execute<{ id: string }>(
    sql`select pedido.id::text as id from unnest(${sql.param([...movimientoIds])}::uuid[]) as pedido(id)
         where ${respaldaAlgoEnPie}`,
  );
  return rows.map((fila) => fila.id);
}
