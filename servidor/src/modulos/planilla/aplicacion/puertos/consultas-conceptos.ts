import type { ConceptoDto } from '../dto/concepto.dto.js';

/** Lecturas para pantallas: devuelven datos planos, sin reconstruir entidades. */
export interface ConsultasConceptos {
  /** Ordenados por su lugar en el recibo y su nombre. */
  listar(): Promise<ConceptoDto[]>;
  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  obtener(conceptoId: string): Promise<ConceptoDto>;
}
