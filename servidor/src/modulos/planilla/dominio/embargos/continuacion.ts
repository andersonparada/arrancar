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

/** Una orden con su lugar en la cadena; `descartada` es la anulada o cerrada por error de registro. */
export interface EslabonDeCadena {
  id: string;
  originalId: string | null;
  /** Ordena como texto. */
  registradaEn: string;
  descartada: boolean;
}

const antesDe = (una: EslabonDeCadena, otra: EslabonDeCadena): boolean =>
  `${una.registradaEn}|${una.id}` < `${otra.registradaEn}|${otra.id}`;

/** A qué órdenes continúa cada una: las de la misma primera registradas antes. La descartada no continúa a ninguna. */
export function antecesorasDe(ordenes: readonly EslabonDeCadena[]): Map<string, string[]> {
  const encadenadas = ordenes.filter(({ originalId, descartada }) => originalId !== null && !descartada);
  return new Map(
    encadenadas.map((orden) => [
      orden.id,
      ordenes
        .filter(({ id, originalId }) => id === orden.originalId || originalId === orden.originalId)
        .filter((otra) => antesDe(otra, orden))
        .map(({ id }) => id),
    ]),
  );
}
