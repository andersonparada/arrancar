import { and, eq, gt, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { MovimientoDelCiclo } from '../../aplicacion/puertos/cierres.js';
import { aplicaciones } from './aplicaciones.tablas.js';
import { cosechas } from './cosechas.tablas.js';
import { costosDelCiclo } from './costos-del-ciclo.tablas.js';
import { labores } from './labores.tablas.js';

/** Lo que cada origen del auxiliar es para quien lee el error. */
const TIPO_DE_ORIGEN: Record<string, MovimientoDelCiclo['tipo']> = {
  jornales: 'labor',
  planilla: 'labor',
  insumos: 'aplicacion',
  asignacion: 'asignacion',
  reparto: 'asignacion',
  depreciacion: 'cargo',
  renta_en_especie: 'asignacion',
  cosecha: 'cosecha',
  traslado_entre_ciclos: 'traslado',
  saldo_inicial: 'saldo_inicial',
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

/**
 * Las cosechas vigentes posteriores: las de formación no pasan por el auxiliar. Las recibidas tras el cierre (subproductos a
 * costo cero) se reconocen por su marca y no cuentan: quedan fuera del costo conjunto aunque el ciclo se reabra.
 */
async function deCosechas(cicloId: string, fecha: string): Promise<MovimientoDelCiclo[]> {
  const filas = await transaccionEnCurso()
    .select({ id: cosechas.id, fecha: cosechas.fecha })
    .from(cosechas)
    .where(
      and(
        eq(cosechas.cicloId, cicloId),
        eq(cosechas.estado, 'vigente'),
        eq(cosechas.recibidaTrasCierre, false),
        gt(cosechas.fecha, fecha),
      ),
    );
  return filas.map((cosecha) => ({ tipo: 'cosecha' as const, ...cosecha }));
}

/** Las labores y aplicaciones vigentes posteriores, aunque no tengan costo (su costo llegaría después a un ciclo cerrado). */
async function sinCosto(cicloId: string, fecha: string): Promise<MovimientoDelCiclo[]> {
  const bd = transaccionEnCurso();
  const deLabores = await bd
    .select({ id: labores.id, fecha: labores.fecha })
    .from(labores)
    .where(and(eq(labores.cicloId, cicloId), eq(labores.estado, 'vigente'), gt(labores.fecha, fecha)));
  const deAplicaciones = await bd
    .select({ id: aplicaciones.id, fecha: aplicaciones.fecha })
    .from(aplicaciones)
    .where(and(eq(aplicaciones.cicloId, cicloId), eq(aplicaciones.estado, 'vigente'), gt(aplicaciones.fecha, fecha)));
  return [
    ...deLabores.map((fila) => ({ tipo: 'labor' as const, ...fila })),
    ...deAplicaciones.map((fila) => ({ tipo: 'aplicacion' as const, ...fila })),
  ];
}

/**
 * Lo que el ciclo tiene vigente con fecha posterior a `fecha`: labores y aplicaciones (con o sin costo), cargos,
 * asignaciones, traslados entre ciclos, saldo inicial y cosechas, del más antiguo al más reciente.
 */
export async function movimientosDespuesDe(cicloId: string, fecha: string): Promise<MovimientoDelCiclo[]> {
  const lista = [
    ...(await delAuxiliar(cicloId, fecha)),
    ...(await sinCosto(cicloId, fecha)),
    ...(await deCosechas(cicloId, fecha)),
  ];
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
