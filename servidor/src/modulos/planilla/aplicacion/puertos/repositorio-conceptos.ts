import type { Referencia } from '../../dominio/ciclos-de-conceptos.js';
import type { Concepto, ConceptoId } from '../../dominio/concepto.js';

/** Guarda y recupera los conceptos para modificarlos. La seguridad por empresa (RLS) limita lo que se ve. */
export interface RepositorioConceptos {
  /** El concepto con las bases que suma (si su base es una suma de conceptos). */
  buscar(id: ConceptoId): Promise<Concepto | null>;
  agregar(concepto: Concepto): Promise<void>;
  /** Guarda lo cambiado y reemplaza sus bases por las del concepto. */
  guardar(concepto: Concepto): Promise<void>;
  eliminar(concepto: Concepto): Promise<void>;
  /** Los de ley que falten; si ya existe uno con esa clave, ese nombre o ese código, lo respeta. */
  sembrar(conceptos: readonly Concepto[]): Promise<void>;
  /** Cuántos conceptos de sistema tiene la empresa: con todos los de ley, no hace falta sembrar. */
  contarDeSistema(): Promise<number>;
  contar(): Promise<number>;
  /** ¿Existen todos esos conceptos en la empresa? */
  existenTodos(ids: readonly string[]): Promise<boolean>;
  /** Todas las referencias entre conceptos de la empresa, para revisar ciclos. */
  referencias(): Promise<Referencia[]>;
  /** ¿Otro concepto lo usa como base de su cálculo? */
  esBaseDeOtro(id: ConceptoId): Promise<boolean>;
}
