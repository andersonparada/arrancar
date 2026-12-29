import type { FiltrosDeRecetas, RecetaDto, RecetaEnListaDto } from '../dto/receta.dto.js';

export interface ConsultasDeRecetas {
  listar(filtros: FiltrosDeRecetas, hoy: string): Promise<RecetaEnListaDto[]>;
  /** @throws RecursoNoEncontrado si no existe. */
  obtener(id: string): Promise<RecetaDto>;
}
