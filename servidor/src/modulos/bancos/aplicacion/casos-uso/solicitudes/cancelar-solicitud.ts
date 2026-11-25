import type { SolicitudConAccionesDto } from '../../dto/solicitud-detallada.dto.js';
import { PERMISO_POR_TIPO } from '../../acciones-de-solicitud.js';
import { AccesoDenegado } from '../../../../core/compartido/aplicacion/errores.js';
import { SoloElSolicitanteCancela } from '../../errores-de-resolucion.js';
import { cerrarSolicitud, type PedidoDeCierre } from './cerrar-solicitud.js';
import type { DependenciasDeResolucion } from './dependencias-de-resolucion.js';

/**
 * Cancela una solicitud pendiente: solo quien la pidió y con el permiso de la acción (cheque, nota o transferencia),
 * con su motivo. Una solicitud no se edita: se cancela y se pide otra.
 */
export class CancelarSolicitud {
  constructor(private readonly dependencias: DependenciasDeResolucion) {}

  /**
   * @throws RecursoNoEncontrado, SolicitudYaResuelta o MotivoDeSolicitudInvalido.
   * @throws SoloElSolicitanteCancela si no la pidió quien cancela; AccesoDenegado si ya no tiene el permiso de la acción.
   */
  ejecutar(pedido: PedidoDeCierre): Promise<SolicitudConAccionesDto> {
    return cerrarSolicitud(
      this.dependencias,
      {
        revisar: ({ operador, puede }, solicitud) => {
          const { solicitadaPor, tipo } = solicitud.instantanea();
          if (solicitadaPor !== operador.usuarioId) throw new SoloElSolicitanteCancela();
          if (!puede(PERMISO_POR_TIPO[tipo])) throw new AccesoDenegado();
        },
        cerrar: (solicitud, { usuarioId, motivo }) => solicitud.cancelar(usuarioId, motivo),
      },
      pedido,
    );
  }
}
