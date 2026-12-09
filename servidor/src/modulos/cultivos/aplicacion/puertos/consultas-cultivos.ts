import type { CultivoDto } from '../dto/cultivo.dto.js';

/** Lecturas para pantallas: devuelven datos planos, sin reconstruir entidades. */
export interface ConsultasCultivos {
  listar(): Promise<CultivoDto[]>;
  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  obtener(cultivoId: string): Promise<CultivoDto>;
}
