import type { TipoDePlanilla } from '../datos-de-planilla.js';

/** Lo que hay que deshacer, en su orden, antes de poder anular un goce. */
export type AccionParaAnular = 'descartar_planilla' | 'anular_pagos' | 'anular_planilla' | 'volver_a_borrador';

export interface PlanillaQueEstorba {
  /** `null` si quien pregunta no ve la planilla por su alcance. */
  id: string | null;
  numero: number;
  anio: number | null;
  tipo: TipoDePlanilla | null;
  estado: 'calculada' | 'aprobada' | 'pagada';
  conPagos: boolean;
  /** Su complementaria en borrador o calculada: mientras exista, la ordinaria no se anula. */
  complementariaSinAprobar?: PasoParaAnular['planilla'];
}

export interface PasoParaAnular {
  accion: AccionParaAnular;
  planilla: Pick<PlanillaQueEstorba, 'id' | 'numero' | 'anio' | 'tipo'>;
}

export interface LoQueUsaElGoce {
  /** Los finiquitos aprobados o pagados que ya restaron estos días: van de primero. */
  finiquitos: readonly PlanillaQueEstorba[];
  /** Aprobadas que van antes que la suya: restaron lo que ella paga o no pagaron los días del goce. */
  aprobadas: readonly PlanillaQueEstorba[];
  /** La planilla de vacaciones que tomó el goce. */
  suya: PlanillaQueEstorba | null;
  /** Ordinarias calculadas sobre sus días: vuelven a borrador. */
  calculadas: readonly PlanillaQueEstorba[];
}

function pasosDe({ complementariaSinAprobar, ...estorba }: PlanillaQueEstorba): PasoParaAnular[] {
  const { id, numero, anio, tipo, estado, conPagos } = estorba;
  const planilla = { id, numero, anio, tipo };
  if (estado === 'calculada') return [{ accion: 'volver_a_borrador', planilla }];
  const pagos: PasoParaAnular[] = estado === 'pagada' || conPagos ? [{ accion: 'anular_pagos', planilla }] : [];
  const descarte: PasoParaAnular[] = complementariaSinAprobar
    ? [{ accion: 'descartar_planilla', planilla: complementariaSinAprobar }]
    : [];
  return [...descarte, ...pagos, { accion: 'anular_planilla', planilla }];
}

const claveDe = ({ numero, anio }: PlanillaQueEstorba): string => `${anio}-${numero}`;

/** Vacía si el goce se puede anular ya. Cada planilla sale una sola vez, en el primer lugar que le toca. */
export function pasosParaAnular({ finiquitos, aprobadas, suya, calculadas }: LoQueUsaElGoce): PasoParaAnular[] {
  const planillas = [...finiquitos, ...aprobadas, ...(suya ? [suya] : []), ...calculadas];
  const unicas = new Map(planillas.map((planilla) => [claveDe(planilla), planilla]));
  return [...unicas.values()].flatMap(pasosDe);
}
