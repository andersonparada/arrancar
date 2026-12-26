import type { AtencionDeRevision, CausaDeRevision } from './datos-del-dia.js';
import { esperanPorLabor } from './atencion-de-revision.js';
import { partirLoGuardado, type PersonaGuardada } from './completar-pendientes.js';
import { novedadesDeLaPersona, type ConceptosDelDia, type NovedadDelPlan } from './novedades-de-la-persona.js';
import { DIA_ENTERO } from './partes-del-dia.js';
import type { PlanDeLaPersona } from './plan-del-dia.js';
import { jornadaDelDia } from './persona-del-dia.js';
import { repartirTotal } from './reparto-de-total.js';

/** Lo que quedó por revisar de una persona y, si la oficina ya lo atendió, con qué lo pagó. */
export interface RevisionPagada {
  causa: CausaDeRevision;
  /** Centésimas de las horas que esperaban; nulas en el descanso o asueto. */
  horas: number | null;
  atencion: AtencionDeRevision | null;
  /** El precio por hora de la novedad de horas extra con que se pagó. */
  precio: string | null;
  /** Centavos del monto con que se pagó aparte o con recargo. */
  monto: number | null;
}

/** Una persona de un día ya guardado, con todo lo que hace falta para volver a estimarla. */
export interface PersonaPorEstimar extends PersonaGuardada {
  /** Las horas extra escritas aparte, en centésimas. */
  horasExtra: number | null;
  enDescanso: boolean;
  revisiones: RevisionPagada[];
}

/** Las horas que esperan, por labor (se recortaron desde el final); el resto eran de las escritas aparte. */
function horasPorLabor({ persona }: Pick<PlanDeLaPersona, 'persona'>, horas: number) {
  const labores = persona.renglones.map((r) => ({ ...r, precio: null, precioPendiente: false }));
  const porLabor = esperanPorLabor(labores, jornadaDelDia(persona), horas);
  return { porLabor, aparte: horas - porLabor.reduce((a, b) => a + b, 0) };
}

/** Las novedades de horas extra con que se atendió lo que esperaba. */
function extrasPagadas(plan: PlanDeLaPersona, revisiones: RevisionPagada[], conceptoId: string): NovedadDelPlan[] {
  return revisiones
    .filter(({ atencion }) => atencion === 'pagada_como_extra')
    .flatMap(({ horas, precio }) => {
      const { porLabor, aparte } = horasPorLabor(plan, horas ?? 0);
      const base = { clase: 'horas' as const, conceptoId, precio, parteDelDia: null, parteGarantizada: null };
      return [
        ...porLabor.map((cantidad, renglon) => ({ ...base, cantidad, renglon })),
        { ...base, cantidad: aparte, renglon: null },
      ].filter(({ cantidad }) => cantidad > 0);
    });
}

/**
 * El mismo plan que se armó al guardar, a partir de lo guardado, con los precios de hoy de sus renglones y con las horas
 * que la oficina ya pagó como extra.
 */
export function planGuardado(guardada: PersonaPorEstimar, conceptos: ConceptosDelDia): PlanDeLaPersona {
  const { partida, pagable } = partirLoGuardado(guardada);
  const sinNovedades = { novedades: [], pagaA: partida.persona.renglones.map(() => null) };
  if (guardada.enDescanso) {
    return { ...partida, ...sinNovedades, revisiones: [{ causa: 'descanso_o_asueto', horas: null }] };
  }
  const del = novedadesDeLaPersona(pagable, conceptos);
  const plan = { ...partida, pagaA: del.pagaA, novedades: del.novedades, revisiones: [] };
  plan.novedades.push(...extrasPagadas(plan, guardada.revisiones, conceptos.horasExtra));
  return plan;
}

/** En descanso o asueto, según la parte del día de cada labor; las horas, donde quedaron o en la de mayor parte. */
function pesosDelPago(plan: PlanDeLaPersona, { causa, horas }: RevisionPagada): number[] {
  const partes = plan.partes!.partes;
  if (causa === 'descanso_o_asueto') return partes.some((p) => p > 0) ? partes : partes.map(() => DIA_ENTERO);
  const { porLabor, aparte } = horasPorLabor(plan, horas ?? 0);
  const mayor = partes.indexOf(Math.max(...partes));
  return porLabor.map((suyas, i) => (i === mayor ? suyas + aparte : suyas));
}

/**
 * Centavos de cada renglón en lo que se pagó aparte. Es un monto: la planilla no le calcula séptimo, así que el costo de
 * la siembra tampoco.
 */
export function loPagadoAparte(plan: PlanDeLaPersona, revisiones: RevisionPagada[]): number[] {
  const suyos = plan.persona.renglones.map(() => 0);
  if (suyos.length === 0) return suyos;
  for (const revision of revisiones) {
    const conMonto = revision.atencion === 'pagada_aparte' || revision.atencion === 'pagada_con_recargo';
    if (!conMonto || revision.monto === null) continue;
    repartirTotal(revision.monto, pesosDelPago(plan, revision)).forEach((monto, i) => (suyos[i]! += monto));
  }
  return suyos;
}
