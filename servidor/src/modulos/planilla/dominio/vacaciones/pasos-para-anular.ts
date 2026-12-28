import type { TipoDePlanilla } from '../datos-de-planilla.js';

/** Lo que hay que deshacer, en su orden, antes de poder anular un goce. */
export type AccionParaAnular = 'anular_finiquito' | 'anular_pagos' | 'anular_planilla' | 'volver_a_borrador';

export interface PlanillaQueEstorba {
  /** `null` si quien pregunta no ve la planilla por su alcance. */
  id: string | null;
  numero: number;
  anio: number | null;
  tipo: TipoDePlanilla | null;
  estado: 'calculada' | 'aprobada' | 'pagada';
  conPagos: boolean;
}

export interface PasoParaAnular {
  accion: AccionParaAnular;
  planilla: Pick<PlanillaQueEstorba, 'id' | 'numero' | 'anio' | 'tipo'> | null;
}

export interface LoQueUsaElGoce {
  /** Un finiquito aprobado o pagado ya restó estos días. */
  finiquitado: boolean;
  /** Aprobadas que van antes que la suya: restaron lo que ella paga o no pagaron los días del goce. */
  aprobadas: readonly PlanillaQueEstorba[];
  /** La planilla de vacaciones que tomó el goce. */
  suya: PlanillaQueEstorba | null;
  /** Ordinarias calculadas sobre sus días: vuelven a borrador. */
  calculadas: readonly PlanillaQueEstorba[];
}

function pasosDe({ id, numero, anio, tipo, estado, conPagos }: PlanillaQueEstorba): PasoParaAnular[] {
  const planilla = { id, numero, anio, tipo };
  if (estado === 'calculada') return [{ accion: 'volver_a_borrador', planilla }];
  const pagos: PasoParaAnular[] = estado === 'pagada' || conPagos ? [{ accion: 'anular_pagos', planilla }] : [];
  return [...pagos, { accion: 'anular_planilla', planilla }];
}

const claveDe = ({ numero, id }: PlanillaQueEstorba): string => id ?? String(numero);

/** Vacía si el goce se puede anular ya. Cada planilla sale una sola vez, en el primer lugar que le toca. */
export function pasosParaAnular({ finiquitado, aprobadas, suya, calculadas }: LoQueUsaElGoce): PasoParaAnular[] {
  const planillas = [...aprobadas, ...(suya ? [suya] : []), ...calculadas];
  const unicas = new Map(planillas.map((planilla) => [claveDe(planilla), planilla]));
  const delFiniquito: PasoParaAnular[] = finiquitado ? [{ accion: 'anular_finiquito', planilla: null }] : [];
  return [...delFiniquito, ...[...unicas.values()].flatMap(pasosDe)];
}
