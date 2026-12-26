import type { ReglaDeAccion } from './acciones-autorizables.js';
import {
  AutoanulacionNoPermitida,
  AutoaprobacionBloqueada,
  AutoaprobacionNoPermitida,
} from './errores-de-autorizaciones.js';
import type { Bloqueo } from './textos-de-quien-autoriza.js';

/** Lo que se sabe de quienes podrían autorizar cuando quien pide se autoriza a sí mismo. */
export interface EntornoDeAutoaprobacion {
  /** Otras personas activas con el permiso (y con la caja, si no es la directa) que podrían autorizar. */
  hayOtrasPersonas: () => Promise<boolean>;
  /** El bloqueo por haberle quitado hace poco a otra persona la posibilidad de autorizar (VU-P8), o `null`. */
  bloqueadaHasta: () => Promise<Bloqueo | null>;
}

/**
 * Autoaprobarse solo se puede en un negocio de una sola persona (§4.8): sin otra persona que pueda autorizar, la
 * acción no es de «solo otra persona» y no se quitó el acceso a alguien con el permiso en los últimos 30 días.
 * @throws AutoanulacionNoPermitida o AutoaprobacionNoPermitida si no corresponde; AutoaprobacionBloqueada (VU-P8).
 */
export async function exigirQueSePuedaAutoaprobar(
  regla: ReglaDeAccion,
  entorno: EntornoDeAutoaprobacion,
): Promise<void> {
  const rechazo = () => (regla.esAnulacion ? new AutoanulacionNoPermitida() : new AutoaprobacionNoPermitida());
  if (regla.soloOtraPersona) throw rechazo();
  if (await entorno.hayOtrasPersonas()) throw rechazo();
  const bloqueo = await entorno.bloqueadaHasta();
  if (bloqueo) throw new AutoaprobacionBloqueada(bloqueo);
}
