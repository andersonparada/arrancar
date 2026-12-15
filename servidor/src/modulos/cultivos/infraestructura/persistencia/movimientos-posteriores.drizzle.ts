import { and, eq, gt, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { MovimientoDelCiclo } from '../../aplicacion/puertos/cierres.js';
import { cosechas } from './cosechas.tablas.js';
import { costosDelCiclo } from './costos-del-ciclo.tablas.js';

/** Lo que cada origen del auxiliar es para quien lee el error. */
const TIPO_DE_ORIGEN: Record<string, MovimientoDelCiclo['tipo']> = {
  jornales: 'labor',
  insumos: 'aplicacion',
  asignacion: 'asignacion',
  reparto: 'asignacion',
  depreciacion: 'cargo',
  renta_en_especie: 'asignacion',
  cosecha: 'cosecha',
};

/** Lo del auxiliar que sigue sumando (lo anulado queda en cero) con fecha del hecho posterior a `fecha`. */
async function delAuxiliar(cicloId: string, fecha: string): Promise<MovimientoDelCiclo[]> {
  const origenes = sql.join(
    Object.keys(TIPO_DE_ORIGEN).map((origen) => sql`${origen}`),
    sql`, `,
  );
  const filas = await transaccionEnCurso()
    .select({
      origen: costosDelCiclo.origen,
      id: costosDelCiclo.origenId,
      fecha: sql<string>`max(${costosDelCiclo.fechaDelHecho})`,
    })
    .from(costosDelCiclo)
    .where(and(eq(costosDelCiclo.cicloId, cicloId), sql`${costosDelCiclo.origen} in (${origenes})`))
    .groupBy(costosDelCiclo.origen, costosDelCiclo.origenId)
    .having(sql`sum(${costosDelCiclo.monto}) <> 0 and max(${costosDelCiclo.fechaDelHecho}) > ${fecha}`);
  return filas.map(({ origen, id, fecha: dia }) => ({ tipo: TIPO_DE_ORIGEN[origen] ?? 'cargo', id, fecha: dia }));
}

/** Las cosechas vigentes posteriores: las de formación no pasan por el auxiliar. */
async function deCosechas(cicloId: string, fecha: string): Promise<MovimientoDelCiclo[]> {
  const filas = await transaccionEnCurso()
    .select({ id: cosechas.id, fecha: cosechas.fecha })
    .from(cosechas)
    .where(and(eq(cosechas.cicloId, cicloId), eq(cosechas.estado, 'vigente'), gt(cosechas.fecha, fecha)));
  return filas.map((cosecha) => ({ tipo: 'cosecha' as const, ...cosecha }));
}

/**
 * Lo que el ciclo tiene vigente con fecha posterior a `fecha`: labores, aplicaciones, cargos, asignaciones y cosechas,
 * del más antiguo al más reciente.
 */
export async function movimientosDespuesDe(cicloId: string, fecha: string): Promise<MovimientoDelCiclo[]> {
  const lista = [...(await delAuxiliar(cicloId, fecha)), ...(await deCosechas(cicloId, fecha))];
  const vistos = new Set<string>();
  return lista
    .filter((movimiento) => !vistos.has(movimiento.id) && vistos.add(movimiento.id))
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
}

/** La fecha del hecho más tardía de lo que el ciclo tiene vigente (costos y cosechas); nula si no tiene nada. */
export async function fechaDelUltimoMovimiento(cicloId: string): Promise<string | null> {
  const todos = await movimientosDespuesDe(cicloId, '0001-01-01');
  return todos.at(-1)?.fecha ?? null;
}
