import type { Preparacion, RenglonDePreparacion } from '../../dominio/preparacion.js';

/** Lo guardado de un ingrediente, con los demás artículos que la receta admite en él. */
export interface IngredienteGuardado extends RenglonDePreparacion {
  alternativas: { articuloId: string; nombre: string }[];
}

export interface RepositorioDePreparaciones {
  /** Lo que sale de las preparaciones vigentes, por línea, en la unidad base; lo quitado no sale. */
  deLineas(lineaIds: readonly string[]): Promise<Map<string, IngredienteGuardado[]>>;
  /** La preparación vigente de una línea, con lo quitado. */
  vigenteDe(lineaId: string): Promise<Preparacion | null>;
  /** La preparación vigente de la línea deja de serlo: se va a anotar otra. */
  cerrarDeLaLinea(lineaId: string): Promise<void>;
  agregar(preparacion: Preparacion, empresaId: string): Promise<void>;
  /** @returns cuántas dejaron de estar vigentes. */
  cerrarDeLaVenta(ventaId: string): Promise<number>;
}
