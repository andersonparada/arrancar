import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { ActividadDeSalarioMinimo } from '../../dominio/salario-minimo.js';

export type ActividadesPorAsistencia = ReadonlyMap<string, (ActividadDeSalarioMinimo | null)[]>;

/**
 * La actividad de cada labor de unas asistencias del día. La lee una función de la base porque quien calcula puede no ver
 * la finca ni el grupo de la cuadrilla en que la persona trabajó.
 */
export async function actividadesDeLasAsistencias(ids: string[]): Promise<ActividadesPorAsistencia> {
  const porAsistencia = new Map<string, (ActividadDeSalarioMinimo | null)[]>();
  if (ids.length === 0) return porAsistencia;
  const lista = sql.join(
    [...new Set(ids)].map((id) => sql`${id}`),
    sql`, `,
  );
  const resultado = await transaccionEnCurso().execute<{
    asistencia_id: string;
    actividad: ActividadDeSalarioMinimo | null;
  }>(sql`select asistencia_id, actividad from planilla.actividades_de_las_asistencias(array[${lista}]::uuid[])`);
  for (const { asistencia_id: id, actividad } of resultado.rows) {
    porAsistencia.set(id, [...(porAsistencia.get(id) ?? []), actividad]);
  }
  return porAsistencia;
}
