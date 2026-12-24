import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { TipoDeAprobacion } from '../dominio/aprobaciones/evaluador-de-aprobacion.js';
import type { AccionesDeSolicitud, SolicitudDetalladaDto } from './dto/solicitud-detallada.dto.js';

export const PERMISO_DE_APROBAR = 'bancos.solicitudes.aprobar';
export const PERMISO_DE_LA_REFERENCIA = 'bancos.solicitudes.registrar-referencia';

/** Solicitar y cancelar usan el permiso de la acción que se pidió aprobar. */
export const PERMISO_POR_TIPO: Record<TipoDeAprobacion, string> = {
  cheque: 'bancos.cheques.emitir',
  nota_de_debito: 'bancos.notas.crear',
  transferencia: 'bancos.transferencias.crear',
};

/** Si quien pregunta tiene el permiso (lo arma la capa http con los permisos de su sesión). */
export type PuedeHacer = (permiso: string) => boolean;

/** Aprobar: otra persona (no quien la pidió, no quien ya aprobó) con el permiso. */
function puedeAprobar(solicitud: SolicitudDetalladaDto, operador: Operador, puede: PuedeHacer): boolean {
  if (solicitud.estado !== 'solicitada' || !puede(PERMISO_DE_APROBAR)) return false;
  const yaAprobo = solicitud.aprobaciones.some((aprobacion) => aprobacion.usuarioId === operador.usuarioId);
  return solicitud.solicitadaPor !== operador.usuarioId && !yaAprobo;
}

/** La referencia del banco se registra (o se corrige) en las notas y transferencias aprobadas que siguen vigentes. */
function puedeRegistrarReferencia(solicitud: SolicitudDetalladaDto, puede: PuedeHacer): boolean {
  const esDeReferencia = solicitud.estado === 'aprobada' && solicitud.tipo !== 'cheque';
  return esDeReferencia && !solicitud.movimientoAnulado && puede(PERMISO_DE_LA_REFERENCIA);
}

const SIN_ACCIONES: AccionesDeSolicitud = {
  puedeAprobar: false,
  puedeRechazar: false,
  puedeCancelar: false,
  puedeRegistrarReferencia: false,
};

/**
 * Qué puede hacer con la solicitud quien la mira. Es la misma regla que valida cada caso de uso: la pantalla solo la
 * usa para mostrar u ocultar botones.
 */
export function accionesDeSolicitud(
  solicitud: SolicitudDetalladaDto,
  operador: Operador,
  puede: PuedeHacer,
): AccionesDeSolicitud {
  // Soporte no resuelve solicitudes (SOP-1): no se le ofrece ningún botón, aunque al mirar tenga los permisos.
  if (operador.esSuperacceso) return SIN_ACCIONES;
  const pendiente = solicitud.estado === 'solicitada';
  const esQuienLaPidio = solicitud.solicitadaPor === operador.usuarioId;
  return {
    puedeAprobar: puedeAprobar(solicitud, operador, puede),
    puedeRechazar: pendiente && puede(PERMISO_DE_APROBAR),
    puedeCancelar: pendiente && esQuienLaPidio && puede(PERMISO_POR_TIPO[solicitud.tipo]),
    puedeRegistrarReferencia: puedeRegistrarReferencia(solicitud, puede),
  };
}
