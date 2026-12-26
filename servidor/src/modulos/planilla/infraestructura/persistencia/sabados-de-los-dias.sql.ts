import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';

/** Lo que quien aprueba conviene que vea de un sábado corto (§6.4). */
export interface SabadoDelDia {
  /** Cuántas personas quedaron con «Así es nuestro sábado». */
  jornadaNormal: number;
  /** Todos los que vinieron pidieron salir antes: si se repite, ya es costumbre y se debe completo. */
  todosPidieronSalir: boolean;
}

/** De esos días, los que caen en sábado; la base solo deja leer las asistencias que quien mira puede ver. */
export async function sabadosDeLosDias(diaIds: readonly string[]): Promise<Map<string, SabadoDelDia>> {
  if (diaIds.length === 0) return new Map();
  const ids = sql.join(
    diaIds.map((id) => sql`${id}::uuid`),
    sql`, `,
  );
  const { rows } = await transaccionEnCurso().execute<{ dia_id: string; normal: number; todos: boolean }>(sql`
    select a.dia_id, count(*) filter (where a.causa_del_dia_incompleto = 'horario_normal')::int as normal,
           bool_and(coalesce(a.causa_del_dia_incompleto = 'acordado', false)) as todos
      from planilla.asistencias_del_dia a
      join planilla.dias_de_cuadrilla d on d.id = a.dia_id and extract(isodow from d.fecha) = 6
     where a.dia_id in (${ids}) and a.vigente and a.situacion = 'presente'
     group by a.dia_id`);
  return new Map(rows.map((f) => [f.dia_id, { jornadaNormal: f.normal, todosPidieronSalir: f.todos }]));
}
