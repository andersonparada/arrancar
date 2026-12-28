import { and, between, desc, eq, inArray, isNotNull, isNull, lt, or, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { AsuetoDeLaEmpresa } from '../../aplicacion/puertos/puertos-de-dias.js';
import { asistenciasDelDia, diasDeCuadrilla } from './dias-de-cuadrilla.tablas.js';
import { asuetosDeEmpresa } from './asuetos-de-empresa.tablas.js';
import { novedades } from './novedades.tablas.js';

/** Las ausencias (de las que el usuario ve) que cubren la fecha. */
export async function conAusencia(trabajadorIds: string[], fecha: string): Promise<Set<string>> {
  if (trabajadorIds.length === 0) return new Set();
  const n = novedades;
  const filas = await transaccionEnCurso()
    .selectDistinct({ id: n.trabajadorId })
    .from(n)
    .where(
      and(
        inArray(n.trabajadorId, trabajadorIds),
        eq(n.estado, 'vigente'),
        eq(n.clase, 'ausencia'),
        sql`${n.fecha} <= ${fecha}::date and ${n.fecha} + ceil(${n.cantidad})::int > ${fecha}::date`,
      ),
    );
  return new Set(filas.map(({ id }) => id));
}

export async function conFiniquitoAprobado(trabajadorIds: string[], fecha: string): Promise<Set<string>> {
  if (trabajadorIds.length === 0) return new Set();
  const { rows } = await transaccionEnCurso().execute<{ trabajador_id: string }>(sql`
    select trabajador_id from planilla.con_finiquito_aprobado(${sql.param(trabajadorIds)}::uuid[], ${fecha}::date)`);
  return new Set(rows.map((f) => f.trabajador_id));
}

/** Los días con trabajo de cada quien, en toda la empresa: la función no dice dónde ni en qué. */
export async function diasTrabajados(
  trabajadorIds: string[],
  desde: string,
  hasta: string,
): Promise<Map<string, number>> {
  if (trabajadorIds.length === 0) return new Map();
  const { rows } = await transaccionEnCurso().execute<{ trabajador_id: string; dias: number }>(sql`
    select trabajador_id, dias
      from planilla.dias_trabajados_en_la_semana(${sql.param(trabajadorIds)}::uuid[], ${desde}::date, ${hasta}::date)`);
  return new Map(rows.map((f) => [f.trabajador_id, f.dias]));
}

/**
 * Las jornadas ordinarias que cada quien lleva entre las dos fechas (un día corto pesa solo sus horas). Solo de lo que
 * quien anota puede ver: lo que no ve manda más horas a revisión, nunca menos.
 */
export async function jornadasOrdinarias(
  trabajadorIds: string[],
  desde: string,
  hasta: string,
): Promise<Map<string, number>> {
  if (trabajadorIds.length === 0) return new Map();
  const [a, d] = [asistenciasDelDia, diasDeCuadrilla];
  const filas = await transaccionEnCurso()
    .select({
      id: a.trabajadorId,
      jornadas: sql<string>`sum(${a.parte} * coalesce(${a.parteDeLaJornada}, 1))::text`,
    })
    .from(a)
    .innerJoin(d, eq(d.id, a.diaId))
    .where(and(inArray(a.trabajadorId, trabajadorIds), eq(a.vigente, true), between(d.fecha, desde, hasta)))
    .groupBy(a.trabajadorId);
  return new Map(filas.map((fila) => [fila.id, Number(fila.jornadas)]));
}

/** De los sábados anotados antes (los últimos primero), si en cada uno todos los que vinieron pidieron salir. */
export async function sabadosAnteriores(cuadrillaId: string, fecha: string, cuantos: number): Promise<boolean[]> {
  if (cuantos <= 0) return [];
  const [a, d] = [asistenciasDelDia, diasDeCuadrilla];
  const filas = await transaccionEnCurso()
    .select({ todos: sql<boolean>`bool_and(coalesce(${a.causaDelDiaIncompleto} = 'acordado', false))` })
    .from(a)
    .innerJoin(d, eq(d.id, a.diaId))
    .where(
      and(
        eq(d.cuadrillaId, cuadrillaId),
        lt(d.fecha, fecha),
        sql`extract(isodow from ${d.fecha}) = 6`,
        and(eq(a.vigente, true), eq(a.situacion, 'presente')),
      ),
    )
    .groupBy(d.id, d.fecha)
    .orderBy(desc(d.fecha))
    .limit(cuantos);
  return filas.map((fila) => fila.todos);
}

export async function asuetosDeLaEmpresa(localidadIds: string[]): Promise<AsuetoDeLaEmpresa[]> {
  const a = asuetosDeEmpresa;
  const deEsas = localidadIds.length === 0 ? undefined : inArray(a.localidadId, localidadIds);
  return transaccionEnCurso()
    .select({
      localidadId: a.localidadId,
      nombre: a.nombre,
      medioDia: a.medioDia,
      repeticion: a.repeticion,
      mes: a.mes,
      dia: a.dia,
      fecha: a.fecha,
      inactivoDesde: a.inactivoDesde,
    })
    .from(a)
    .where(and(or(eq(a.activo, true), isNotNull(a.inactivoDesde)), or(isNull(a.localidadId), deEsas)));
}
