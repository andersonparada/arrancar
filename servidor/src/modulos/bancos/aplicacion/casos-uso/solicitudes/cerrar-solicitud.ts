import type { Solicitud } from '../../../dominio/solicitud.js';
import { exigirPendiente } from '../../control-de-aprobacion.js';
import type { SolicitudConAccionesDto } from '../../dto/solicitud-detallada.dto.js';
import { solicitudBloqueada, type DependenciasDeResolucion } from './dependencias-de-resolucion.js';
import { fichaDeSolicitud, type PedidoSobreUnaSolicitud } from './ficha-de-solicitud.js';

export interface PedidoDeCierre extends PedidoSobreUnaSolicitud {
  motivo: string;
}

/** Lo que cambia entre rechazar y cancelar: quién puede y cómo se cierra la solicitud. */
export interface FormaDeCierre {
  /** Revisa quién cierra; se llama con la solicitud bloqueada y todavía pendiente. */
  revisar(pedido: PedidoDeCierre, solicitud: Solicitud): void;
  cerrar(solicitud: Solicitud, { usuarioId, motivo }: { usuarioId: string; motivo: string }): void;
}

/**
 * Cierra una solicitud pendiente sin ejecutarla (rechazarla o cancelarla) y deja en la auditoría `anular`, con
 * la solicitud como estaba y el motivo, en la misma transacción.
 */
export function cerrarSolicitud(
  dependencias: DependenciasDeResolucion,
  forma: FormaDeCierre,
  pedido: PedidoDeCierre,
): Promise<SolicitudConAccionesDto> {
  const { unidadDeTrabajo, repositorio, consultas, auditoria } = dependencias;
  const { operador, solicitudId, motivo } = pedido;
  return unidadDeTrabajo.ejecutar(operador, async () => {
    const solicitud = await solicitudBloqueada(repositorio, solicitudId);
    exigirPendiente(solicitud.instantanea());
    forma.revisar(pedido, solicitud);
    const anterior = await consultas.detallada(solicitudId);
    forma.cerrar(solicitud, { usuarioId: operador.usuarioId, motivo });
    await repositorio.guardar(solicitud);
    await auditoria.registrar({
      recurso: 'bancos.solicitudes',
      registroId: solicitudId,
      accion: 'anular',
      anterior,
      motivo: solicitud.instantanea().motivo,
    });
    return fichaDeSolicitud(consultas, solicitudId, pedido);
  });
}
