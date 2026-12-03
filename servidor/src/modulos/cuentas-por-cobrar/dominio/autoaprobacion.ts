import { DIAS_DE_BLOQUEO_DE_AUTOAPROBACION, type ReglaDeAccion } from './acciones-autorizables.js';
import {
  AutoanulacionNoPermitida,
  AutoaprobacionBloqueada,
  AutoaprobacionNoPermitida,
} from './errores-de-autorizaciones.js';

/** Lo que se sabe de quienes podrían autorizar cuando quien pide se autoriza a sí mismo. */
export interface EntornoDeAutoaprobacion {
  /** Otras personas activas con el permiso (y con la caja, si no es la directa) que podrían autorizar. */
  hayOtrasPersonas: () => Promise<boolean>;
  /** Se le quitó el acceso a otra persona con el permiso en los últimos días (VU-P8). */
  seQuitoAccesoAOtraPersona: () => Promise<boolean>;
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
  if (await entorno.seQuitoAccesoAOtraPersona()) throw new AutoaprobacionBloqueada(DIAS_DE_BLOQUEO_DE_AUTOAPROBACION);
}
