import type { SolicitudConAccionesDto } from '../../dto/solicitud-detallada.dto.js';
import type { ConsultasDeSolicitudes } from '../../puertos/repositorio-de-solicitudes.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { fichaDeSolicitud, type PedidoSobreUnaSolicitud } from './ficha-de-solicitud.js';

/** La ficha de una solicitud: su historia, el movimiento que nació de ella y lo que quien la mira puede hacer. */
export class ObtenerSolicitud {
  constructor(private readonly dependencias: { unidadDeTrabajo: UnidadDeTrabajo; consultas: ConsultasDeSolicitudes }) {}

  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  ejecutar(pedido: PedidoSobreUnaSolicitud): Promise<SolicitudConAccionesDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(pedido.operador, () => fichaDeSolicitud(consultas, pedido.solicitudId, pedido));
  }
}
