import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';

/** Lo que quien aprueba conviene que vea de un día corto (§6.4). */
export interface SabadoDelDia {
  /** Cuántas personas quedaron con la jornada normal corta. */
  jornadaNormal: number;
  /** Solo en sábado: todos los que vinieron pidieron salir antes; si se repite, ya es costumbre. */
  todosPidieronSalir: boolean;
  cuadrillaId: string;
  /** Ni la cuadrilla ni la empresa tienen un horario corto fijado para ese día de la semana. */
  sinHorarioFijo: boolean;
}

interface Fila extends Record<string, unknown> {
  dia_id: string;
  normal: number;
  todos: boolean;
  cuadrilla_id: string;
  sin_horario: boolean;
}

async function contar(diaIds: readonly string[]): Promise<Fila[]> {
  const ids = sql.join(
    diaIds.map((id) => sql`${id}::uuid`),
    sql`, `,
  );
  const { rows } = await transaccionEnCurso().execute<Fila>(sql`
    select a.dia_id, d.cuadrilla_id,
           count(*) filter (where a.causa_del_dia_incompleto = 'horario_normal')::int as normal,
           bool_and(coalesce(a.causa_del_dia_incompleto = 'acordado', false))
             and extract(isodow from d.fecha) = 6 as todos,
           not exists (select 1 from planilla.horarios_cortos h
                        where h.estado = 'vigente' and h.modo = 'corto' and h.dia_de_la_semana = extract(isodow from d.fecha)
                          and (h.cuadrilla_id is null or h.cuadrilla_id = d.cuadrilla_id)) as sin_horario
      from planilla.asistencias_del_dia a
      join planilla.dias_de_cuadrilla d on d.id = a.dia_id
     where a.dia_id in (${ids}) and a.vigente and a.situacion = 'presente'
     group by a.dia_id, d.id
    having count(*) filter (where a.causa_del_dia_incompleto = 'horario_normal') > 0
        or extract(isodow from d.fecha) = 6`);
  return rows;
}

/** De esos días, los que tienen algo que contar; la base solo deja leer las asistencias que quien mira puede ver. */
export async function sabadosDeLosDias(diaIds: readonly string[]): Promise<Map<string, SabadoDelDia>> {
  if (diaIds.length === 0) return new Map();
  const rows = await contar(diaIds);
  return new Map(
    rows.map((f) => [
      f.dia_id,
      {
        ...{ jornadaNormal: f.normal, todosPidieronSalir: f.todos },
        ...{ cuadrillaId: f.cuadrilla_id, sinHorarioFijo: f.sin_horario },
      },
    ]),
  );
}
