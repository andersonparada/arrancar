import { and, eq, gte, inArray, isNull, lte, ne, or } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { PlanillaParaLeer } from '../../aplicacion/puertos/puertos-de-calculo.js';
import type { NovedadDeCalculo } from '../../dominio/calculo/entrada.js';
import { sumarDias } from '../../dominio/periodos-de-planilla.js';
import { actividadesDeLasAsistencias, type ActividadesPorAsistencia } from './actividades-de-labor.drizzle.js';
import { novedades } from './novedades.tablas.js';
import { planillas } from './planillas.tablas.js';

/** Cuántos días antes del período se leen las novedades que completan una semana o un promedio (art. 129 y séptimo). */
const DIAS_PREVIOS = 14;

type Fila = typeof novedades.$inferSelect;

/** Las novedades de una persona tal como las usa el motor. */
export interface NovedadesDeLaPersona {
  delPeriodo: NovedadDeCalculo[];
  previas: NovedadDeCalculo[];
  /** Las del período que otra planilla ya tomó (solo en una complementaria): completan el séptimo y el promedio del asueto. */
  yaTomadas: NovedadDeCalculo[];
  /** Las de clase `monto` que entran en la planilla, con quien las registró (S1). */
  deMonto: { id: string; registradaPor: string | null }[];
  /** Todas las que esta planilla toma. */
  tomadas: string[];
}

const paraElMotor = (fila: Fila, actividades: ActividadesPorAsistencia): NovedadDeCalculo => ({
  id: fila.id,
  fecha: fila.fecha,
  clase: fila.clase,
  motivoDeAusencia: fila.motivoDeAusencia,
  conceptoId: fila.conceptoId,
  cantidad: fila.cantidad,
  monto: fila.monto,
  precio: fila.precio,
  parteDelDia: fila.parteDelDia,
  parteGarantizada: fila.parteGarantizada,
  periodoDePrestacion: fila.periodoDePrestacion,
  actividadesDeLabor: actividades.get(fila.asistenciaDelDiaId ?? ''),
});

/** Las novedades vigentes del grupo en el período que ninguna otra planilla tomó (o que esta ya tomó, al recalcular). */
export async function novedadesPendientes(planilla: PlanillaParaLeer): Promise<Fila[]> {
  return transaccionEnCurso()
    .select()
    .from(novedades)
    .where(
      and(
        eq(novedades.estado, 'vigente'),
        eq(novedades.grupoDePagoId, planilla.grupoDePagoId),
        gte(novedades.fecha, planilla.desde),
        lte(novedades.fecha, planilla.hasta),
        or(isNull(novedades.planillaId), eq(novedades.planillaId, planilla.planillaId)),
      ),
    );
}

/** Las novedades vigentes de las personas en los días previos al período (de cualquier planilla: solo se leen). */
async function previasDe(planilla: PlanillaParaLeer, trabajadorIds: string[]): Promise<Fila[]> {
  if (trabajadorIds.length === 0) return [];
  return transaccionEnCurso()
    .select()
    .from(novedades)
    .where(
      and(
        eq(novedades.estado, 'vigente'),
        inArray(novedades.trabajadorId, trabajadorIds),
        gte(novedades.fecha, sumarDias(planilla.desde, -DIAS_PREVIOS)),
        lte(novedades.fecha, sumarDias(planilla.desde, -1)),
      ),
    );
}

/** Las novedades vigentes de las personas en el período que otra planilla aprobada o pagada ya tomó (como lo ya pagado, que solo cuenta esas). */
async function yaTomadasDe(planilla: PlanillaParaLeer, trabajadorIds: string[]): Promise<Fila[]> {
  if (planilla.tipo !== 'complementaria' || trabajadorIds.length === 0) return [];
  const filas = await transaccionEnCurso()
    .select({ novedad: novedades })
    .from(novedades)
    .innerJoin(planillas, eq(planillas.id, novedades.planillaId))
    .where(
      and(
        eq(novedades.estado, 'vigente'),
        inArray(novedades.trabajadorId, trabajadorIds),
        gte(novedades.fecha, planilla.desde),
        lte(novedades.fecha, planilla.hasta),
        ne(novedades.planillaId, planilla.planillaId),
        inArray(planillas.estado, ['aprobada', 'pagada']),
      ),
    );
  return filas.map((f) => f.novedad);
}

interface FilasLeidas {
  pendientes: Fila[];
  previas: Fila[];
  yaTomadas: Fila[];
}

function agrupar(
  { pendientes, previas, yaTomadas }: FilasLeidas,
  actividades: ActividadesPorAsistencia,
): Map<string, NovedadesDeLaPersona> {
  const resultado = new Map<string, NovedadesDeLaPersona>();
  const de = (id: string) => {
    const actual = resultado.get(id) ?? { delPeriodo: [], previas: [], yaTomadas: [], deMonto: [], tomadas: [] };
    resultado.set(id, actual);
    return actual;
  };
  for (const fila of pendientes) {
    const persona = de(fila.trabajadorId);
    persona.delPeriodo.push(paraElMotor(fila, actividades));
    persona.tomadas.push(fila.id);
    if (fila.clase === 'monto') persona.deMonto.push({ id: fila.id, registradaPor: fila.creadoPor });
  }
  for (const fila of previas) de(fila.trabajadorId).previas.push(paraElMotor(fila, actividades));
  for (const fila of yaTomadas) de(fila.trabajadorId).yaTomadas.push(paraElMotor(fila, actividades));
  return resultado;
}

/** Agrupa las novedades pendientes y las previas por persona. */
export async function novedadesPorPersona(
  planilla: PlanillaParaLeer,
  trabajadorIds: string[],
): Promise<Map<string, NovedadesDeLaPersona>> {
  const filas: FilasLeidas = {
    pendientes: (await novedadesPendientes(planilla)).filter((fila) => trabajadorIds.includes(fila.trabajadorId)),
    previas: await previasDe(planilla, trabajadorIds),
    yaTomadas: await yaTomadasDe(planilla, trabajadorIds),
  };
  const todas = [...filas.pendientes, ...filas.previas, ...filas.yaTomadas];
  return agrupar(filas, await actividadesDeLasAsistencias(todas.flatMap((fila) => fila.asistenciaDelDiaId ?? [])));
}
