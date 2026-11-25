import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import type { SolicitudDto } from '../aplicacion/dto/solicitud.dto.js';
import type {
  ConsultasDeSolicitudes,
  RepositorioDeSolicitudes,
} from '../aplicacion/puertos/repositorio-de-solicitudes.js';
import type { Solicitud } from '../dominio/solicitud.js';

function aDto(solicitud: Solicitud): SolicitudDto {
  const { id, empresaId, resueltaEn, ejecutadaEn, ...datos } = solicitud.instantanea();
  return {
    ...datos,
    id: id.valor,
    resueltaEn: resueltaEn?.toISOString() ?? null,
    ejecutadaEn: ejecutadaEn?.toISOString() ?? null,
  };
}

/** Guarda las solicitudes en memoria y responde tanto de repositorio como de consultas. */
export class SolicitudesEnMemoria implements RepositorioDeSolicitudes, ConsultasDeSolicitudes {
  readonly registros = new Map<string, Solicitud>();

  async agregar(solicitud: Solicitud): Promise<void> {
    this.registros.set(solicitud.id.valor, solicitud);
  }

  async obtener(solicitudId: string): Promise<SolicitudDto> {
    const solicitud = this.registros.get(solicitudId);
    if (!solicitud) throw new RecursoNoEncontrado('La solicitud');
    return aDto(solicitud);
  }
}
