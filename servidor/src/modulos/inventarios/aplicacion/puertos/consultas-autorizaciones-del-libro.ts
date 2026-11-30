import type { AutorizacionDelLibroDto } from '../dto/autorizacion-del-libro.dto.js';

/** Lecturas para pantallas: devuelven datos planos, sin reconstruir entidades. */
export interface ConsultasAutorizacionesDelLibro {
  listar(): Promise<AutorizacionDelLibroDto[]>;
  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  obtener(autorizacionDelLibroId: string): Promise<AutorizacionDelLibroDto>;
}
