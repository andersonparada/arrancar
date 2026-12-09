import type { FierroDto } from '../dto/fierro.dto.js';

/** Lecturas para pantallas: devuelven datos planos, sin reconstruir entidades. */
export interface ConsultasFierros {
  listar(): Promise<FierroDto[]>;
  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  obtener(fierroId: string): Promise<FierroDto>;
}
