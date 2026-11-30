import type { ConceptoDeCaja, ConceptoDeCajaId } from '../../dominio/concepto-de-caja.js';

/** Guarda y recupera los conceptos de caja para modificarlos. La seguridad por empresa (RLS) limita lo que se ve. */
export interface RepositorioConceptosDeCaja {
  buscar(id: ConceptoDeCajaId): Promise<ConceptoDeCaja | null>;
  agregar(conceptoDeCaja: ConceptoDeCaja): Promise<void>;
  guardar(conceptoDeCaja: ConceptoDeCaja): Promise<void>;
  eliminar(conceptoDeCaja: ConceptoDeCaja): Promise<void>;
  /** Si la empresa ya tiene algún concepto (sembrado o propio). */
  hayAlguno(): Promise<boolean>;
  /** Agrega los conceptos iniciales; el que choque por nombre se deja como está. */
  sembrar(conceptos: readonly ConceptoDeCaja[]): Promise<void>;
}
