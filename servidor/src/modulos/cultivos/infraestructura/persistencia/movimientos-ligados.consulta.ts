import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { AsignacionesDeUnMovimiento } from '../../dominio/ligas-de-asignaciones.js';

/**
 * De esos movimientos de Bancos, los que tienen costos asignados (vigentes o ya anulados), en una sola consulta. Usa una
 * función `security definer`: quien mira Bancos puede no ver la localidad del ciclo.
 */
export async function asignacionesDeLosMovimientos(
  movimientoIds: readonly string[],
): Promise<AsignacionesDeUnMovimiento[]> {
  const { rows } = await transaccionEnCurso().execute<{ movimiento_id: string; vigentes: boolean }>(
    sql`select movimiento_id::text, vigentes
          from cultivos.asignaciones_de_movimientos(${sql.param([...movimientoIds])}::uuid[])`,
  );
  return rows.map((fila) => ({ movimientoId: fila.movimiento_id, vigentes: fila.vigentes }));
}
