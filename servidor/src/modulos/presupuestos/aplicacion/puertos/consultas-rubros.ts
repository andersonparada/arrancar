import type { RubroDto } from '../dto/rubro.dto.js';

/** Lecturas para pantallas: devuelven datos planos, sin reconstruir entidades. */
export interface ConsultasRubros {
  listar(): Promise<RubroDto[]>;
  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  obtener(rubroId: string): Promise<RubroDto>;
}
