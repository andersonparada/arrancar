import type { ConceptoDeCajaDto } from '../dto/concepto-de-caja.dto.js';

/** Lecturas para pantallas: devuelven datos planos, sin reconstruir entidades. */
export interface ConsultasConceptosDeCaja {
  listar(): Promise<ConceptoDeCajaDto[]>;
  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  obtener(conceptoDeCajaId: string): Promise<ConceptoDeCajaDto>;
}
