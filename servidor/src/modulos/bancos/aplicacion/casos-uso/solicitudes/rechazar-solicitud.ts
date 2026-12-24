import type { SolicitudConAccionesDto } from '../../dto/solicitud-detallada.dto.js';
import { cerrarSolicitud, type PedidoDeCierre } from './cerrar-solicitud.js';
import type { DependenciasDeResolucion } from './dependencias-de-resolucion.js';

/**
 * Rechaza una solicitud pendiente, con su motivo. Quien tiene `bancos.solicitudes.aprobar` puede rechazar aunque otro
 * aprobador ya haya aprobado (de dos niveles, falta una). Soporte no rechaza: la ruta se le niega (SOP-1).
 */
export class RechazarSolicitud {
  constructor(private readonly dependencias: DependenciasDeResolucion) {}

  /**
   * @throws RecursoNoEncontrado, SolicitudYaResuelta o MotivoDeSolicitudInvalido.
   */
  ejecutar(pedido: PedidoDeCierre): Promise<SolicitudConAccionesDto> {
    return cerrarSolicitud(
      this.dependencias,
      {
        revisar: () => undefined,
        cerrar: (solicitud, { usuarioId, motivo }) => solicitud.rechazar(usuarioId, motivo),
      },
      pedido,
    );
  }
}
