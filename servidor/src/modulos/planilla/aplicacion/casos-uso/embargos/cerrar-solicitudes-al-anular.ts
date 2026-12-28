/** Lo que esperaba sobre una orden que se anula ya no tiene qué autorizar (§43.20). */
import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { esEmbargo } from '../../../dominio/datos-de-descuento.js';
import type { DescuentoDto } from '../../dto/descuento.dto.js';
import type { AutorizacionDeEmbargo, RepositorioDeAutorizaciones } from '../../puertos/puertos-de-embargos.js';
import { RECURSO_DE_AUTORIZACIONES } from './solicitudes-de-embargo.js';

export const MOTIVO_POR_ORDEN_ANULADA = 'La orden se anuló: ya no hay nada que autorizar.';

interface Dependencias {
  autorizaciones: RepositorioDeAutorizaciones;
  auditoria: Auditoria;
}

/** Quien pidió no rechaza lo suyo: lo propio queda retirado. */
function comoSeCierra(operador: Operador, { solicitadaPor }: AutorizacionDeEmbargo) {
  return solicitadaPor === operador.usuarioId
    ? { estado: 'retirada' as const, accion: 'anular' as const }
    : { estado: 'rechazada' as const, accion: 'descartar' as const };
}

/**
 * Rechaza, con su motivo y su rastro, todas las solicitudes pendientes de la orden anulada o que le pasaban dinero.
 * Se llama en la misma transacción que la anulación y antes de pedir la confirmación de que fue un error.
 */
export async function cerrarSolicitudesDeLaOrdenAnulada(
  { autorizaciones, auditoria }: Dependencias,
  operador: Operador,
  { id: descuentoId, clase }: Pick<DescuentoDto, 'id' | 'clase'>,
): Promise<void> {
  if (!esEmbargo(clase)) return;
  const pendientes = await autorizaciones.listar('solicitada');
  const suyas = pendientes.filter((una) => una.descuentoId === descuentoId || una.ordenDestinoId === descuentoId);
  for (const solicitud of suyas) {
    const { estado, accion } = comoSeCierra(operador, solicitud);
    const motivo = MOTIVO_POR_ORDEN_ANULADA;
    await autorizaciones.resolver(solicitud.id, { estado, motivo, documentoRevisado: null });
    await auditoria.registrar({
      recurso: RECURSO_DE_AUTORIZACIONES,
      registroId: solicitud.id,
      accion,
      anterior: solicitud,
      motivo,
    });
  }
}
