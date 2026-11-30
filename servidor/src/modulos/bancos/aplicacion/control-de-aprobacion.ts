import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { PropiedadesDeSolicitud } from '../dominio/solicitud.js';
import {
  AprobadorEsElSolicitante,
  SolicitudYaResuelta,
  SuperaccesoNoAprueba,
  YaAprobada,
} from './errores-de-resolucion.js';

/**
 * @throws SolicitudYaResuelta si ya no está «solicitada» (otro aprobador, el solicitante o un rechazo se adelantaron).
 */
export function exigirPendiente(solicitud: Readonly<PropiedadesDeSolicitud>): void {
  if (solicitud.estado !== 'solicitada') throw new SolicitudYaResuelta();
}

/**
 * Las reglas de quien aprueba (A-7 y A-9): ni el superacceso, ni quien pidió el pago, ni quien ya aprobó. Ningún
 * permiso salta estas reglas.
 * @returns si con esta aprobación se llega a las que pide el nivel.
 * @throws SuperaccesoNoAprueba, AprobadorEsElSolicitante o YaAprobada.
 */
export function revisarAprobacion(
  solicitud: Readonly<PropiedadesDeSolicitud>,
  { operador, previos }: { operador: Operador; previos: readonly string[] },
): { completa: boolean } {
  if (operador.esSuperacceso) throw new SuperaccesoNoAprueba();
  if (solicitud.solicitadaPor === operador.usuarioId) throw new AprobadorEsElSolicitante();
  if (previos.includes(operador.usuarioId)) throw new YaAprobada();
  return { completa: previos.length + 1 >= solicitud.aprobacionesRequeridas };
}
