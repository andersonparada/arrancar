import { and, eq, gt, gte, inArray, isNull, lte, ne, or, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { PlanillaParaLeer } from '../../aplicacion/puertos/puertos-de-calculo.js';
import type { NovedadDeCalculo } from '../../dominio/calculo/entrada.js';
import { DIAS_PREVIOS, DIAS_PREVIOS_DE_SUSPENSION, sumarDias } from '../../dominio/periodos-de-planilla.js';
import { actividadesDeLasAsistencias, type ActividadesPorAsistencia } from './actividades-de-labor.drizzle.js';
import { novedades } from './novedades.tablas.js';
import { planillas } from './planillas.tablas.js';

type Fila = typeof novedades.$inferSelect;

/** El goce de vacaciones no lo toma la ordinaria: se paga en su propia planilla (GOCE-1). */
const SIN_GOCES = sql`${novedades.motivoDeAusencia} is distinct from 'vacaciones'`;

/** Las novedades de una persona tal como las usa el motor. */
export interface NovedadesDeLaPersona {
  delPeriodo: NovedadDeCalculo[];
  previas: NovedadDeCalculo[];
  /** Las que otra planilla ya tomó: las del período (solo en una complementaria) y las incapacidades posteriores. */
  yaTomadas: NovedadDeCalculo[];
  /** Las de clase `monto` que entran en la planilla, con quien las registró (S1). */
  deMonto: { id: string; registradaPor: string | null }[];
  /** Todas las que esta planilla toma. */
  tomadas: string[];
}

/** De una comisión, cuándo se ganó y los días declarados. */
export const cuandoSeGano = ({ comision }: Fila) => {
  const { ganadaEn = null, ganadaDesde = null, ganadaHasta = null, diasTrabajados = null } = comision ?? {};
  return { ganadaEn, ganadaDesde, ganadaHasta, diasTrabajados };
};

export const paraElMotor = (fila: Fila, actividades: ActividadesPorAsistencia): NovedadDeCalculo => ({
  id: fila.id,
  fecha: fila.fecha,
  clase: fila.clase,
  motivoDeAusencia: fila.motivoDeAusencia,
  conceptoId: fila.conceptoId,
  cantidad: fila.cantidad,
  monto: fila.monto,
  precio: fila.precio,
  descansoMovidoA: fila.descansoMovidoA,
  parteDelDia: fila.parteDelDia,
  parteGarantizada: fila.parteGarantizada,
  periodoDePrestacion: fila.periodoDePrestacion,
  ...cuandoSeGano(fila),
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
        SIN_GOCES,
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
        SIN_GOCES,
        inArray(novedades.trabajadorId, trabajadorIds),
        or(
          gte(novedades.fecha, sumarDias(planilla.desde, -DIAS_PREVIOS)),
          and(
            inArray(novedades.motivoDeAusencia, ['suspension_igss', 'suspension_sin_cobertura_igss']),
            gte(novedades.fecha, sumarDias(planilla.desde, -DIAS_PREVIOS_DE_SUSPENSION)),
          ),
        ),
        lte(novedades.fecha, sumarDias(planilla.desde, -1)),
      ),
    );
}

/**
 * Las novedades vigentes de las personas que otra planilla aprobada o pagada ya tomó (como lo ya pagado, que solo cuenta
 * esas): en la complementaria, las del período; en todas, las incapacidades posteriores, para seguir la racha de una que se
 * anotó tarde en su comienzo (si su primer día se pagó lo dicen los acumulados).
 */
async function yaTomadasDe(planilla: PlanillaParaLeer, trabajadorIds: string[]): Promise<Fila[]> {
  if (trabajadorIds.length === 0) return [];
  const delPeriodo = and(gte(novedades.fecha, planilla.desde), lte(novedades.fecha, planilla.hasta));
  const posteriores = and(
    eq(novedades.motivoDeAusencia, 'suspension_igss'),
    gt(novedades.fecha, planilla.hasta),
    lte(novedades.fecha, sumarDias(planilla.hasta, DIAS_PREVIOS_DE_SUSPENSION)),
  );
  const filas = await transaccionEnCurso()
    .select({ novedad: novedades })
    .from(novedades)
    .innerJoin(planillas, eq(planillas.id, novedades.planillaId))
    .where(
      and(
        eq(novedades.estado, 'vigente'),
        SIN_GOCES,
        inArray(novedades.trabajadorId, trabajadorIds),
        planilla.tipo === 'complementaria' ? or(delPeriodo, posteriores) : posteriores,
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
