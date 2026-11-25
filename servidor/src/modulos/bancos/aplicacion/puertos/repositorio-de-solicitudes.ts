import type { Solicitud } from '../../dominio/solicitud.js';
import type { SolicitudDto } from '../dto/solicitud.dto.js';

/** Guarda las solicitudes. La seguridad por empresa (RLS) limita lo que se ve. */
export interface RepositorioDeSolicitudes {
  agregar(solicitud: Solicitud): Promise<void>;
}

/** Lecturas de las solicitudes para las pantallas. */
export interface ConsultasDeSolicitudes {
  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  obtener(solicitudId: string): Promise<SolicitudDto>;
}
