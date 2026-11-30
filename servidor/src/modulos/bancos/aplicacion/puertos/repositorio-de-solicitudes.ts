import type { Solicitud } from '../../dominio/solicitud.js';
import type { SolicitudDto } from '../dto/solicitud.dto.js';
import type { FiltroDeSolicitudes, SolicitudDetalladaDto } from '../dto/solicitud-detallada.dto.js';

/** Guarda las solicitudes. La seguridad por empresa (RLS) limita lo que se ve. */
export interface RepositorioDeSolicitudes {
  agregar(solicitud: Solicitud): Promise<void>;
  /** La solicitud, bloqueada hasta el fin de la transacción (`select … for update`): dos aprobadores no la resuelven a la vez. */
  bloquear(solicitudId: string): Promise<Solicitud | null>;
  guardar(solicitud: Solicitud): Promise<void>;
  /** Quiénes ya la aprobaron. */
  aprobadoresDe(solicitudId: string): Promise<string[]>;
  /** Solo se agrega: la aplicación no cambia ni borra aprobaciones. */
  agregarAprobacion(solicitudId: string, usuarioId: string): Promise<void>;
}

/** Lecturas de las solicitudes para las pantallas. */
export interface ConsultasDeSolicitudes {
  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  obtener(solicitudId: string): Promise<SolicitudDto>;
  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  detallada(solicitudId: string): Promise<SolicitudDetalladaDto>;
  /** Más recientes primero; sin `pagina`, todas (para el reporte). */
  listar(
    filtro: FiltroDeSolicitudes & { usuarioId: string },
    pagina?: { numero: number; porPagina: number },
  ): Promise<{ solicitudes: SolicitudDetalladaDto[]; total: number }>;
  /** Notas y transferencias aprobadas hace más de `dias` días sin la referencia del banco. */
  contarSinReferencia(diasSinReferencia: number): Promise<number>;
}
