/** La orden que continúa a otra del mismo embargo: reducción, aclaración o reemplazo (PL-EMB-2). */
import { ContinuacionInvalida } from './errores-de-continuacion.js';

/** La orden que se quiere continuar, con la primera de su cadena. */
export interface OrdenPorContinuar {
  originalId: string;
  trabajadorId: string;
  clase: string;
  /** La de la primera: la continuación la conserva. */
  fechaDeNotificacion: string | null;
  /** El día en que se recibió la resolución que la terminó; nulo si no la terminó una reducción o aclaración. */
  resolucionRecibidaEl: string | null;
}

export interface Continuacion {
  ordenOriginalId: string;
  fechaDeNotificacion: string;
  /** El oficio nuevo no puede ser posterior a este día. */
  oficioHasta: string;
}

/** Una orden de la que se puede elegir continuar; `puedeContinuarse` es falso mientras la anterior siga vigente. */
export interface OrdenContinuable {
  descuentoId: string;
  expediente: string | null;
  fechaDeNotificacion: string | null;
  resolucionRecibidaEl: string | null;
  puedeContinuarse: boolean;
}

/** @throws ContinuacionInvalida */
export function continuacionDe(
  anterior: OrdenPorContinuar | null,
  nueva: { trabajadorId: string; clase: string },
): Continuacion {
  const { originalId, fechaDeNotificacion, resolucionRecibidaEl } = anterior ?? {};
  const laMisma = anterior?.trabajadorId === nueva.trabajadorId && anterior.clase === nueva.clase;
  if (!laMisma || !originalId) {
    throw new ContinuacionInvalida('Solo se continúa una orden de la misma persona y de la misma clase.');
  }
  if (!resolucionRecibidaEl || !fechaDeNotificacion) throw new ContinuacionInvalida();
  return { ordenOriginalId: originalId, fechaDeNotificacion, oficioHasta: resolucionRecibidaEl };
}
