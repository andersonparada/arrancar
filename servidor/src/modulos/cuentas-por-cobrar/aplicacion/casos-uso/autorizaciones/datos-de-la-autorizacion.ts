import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { AutorizacionConcedidaDto, SolicitudDeAutorizacion } from '../../dto/autorizacion.dto.js';
import type { AutorizacionEmitida } from '../../puertos/puertos-de-autorizaciones.js';

/** Una autorización: quién la pide, quién la da (si ya se sabe) y si fue la misma persona. */
export interface DatosDeLaAutorizacion {
  solicitud: SolicitudDeAutorizacion;
  operador: Operador;
  autorizadorId: string | null;
  autoaprobada: boolean;
}

/** Nunca la contraseña ni el hash: solo quién pide, quién autoriza, qué acción, en qué caja y cuánto. */
export function datosAuditados({ solicitud, operador, autorizadorId, autoaprobada }: DatosDeLaAutorizacion) {
  return {
    accion: solicitud.accion,
    cajaId: solicitud.cajaId,
    monto: solicitud.monto,
    solicitadaPor: operador.usuarioId,
    autorizadaPor: autorizadorId,
    autoaprobada,
  };
}

export function aDto(emitida: AutorizacionEmitida, concedida: DatosDeLaAutorizacion): AutorizacionConcedidaDto {
  return {
    autorizacionId: emitida.id,
    autorizadaPor: concedida.autorizadorId ?? '',
    autoaprobada: concedida.autoaprobada,
    expiraEn: emitida.expiraEn.toISOString(),
  };
}
