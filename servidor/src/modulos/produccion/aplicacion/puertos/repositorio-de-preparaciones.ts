import type { Preparacion, RenglonDePreparacion } from '../../dominio/preparacion.js';

export interface RepositorioDePreparaciones {
  /** Los ingredientes de las preparaciones vigentes, por línea; las cantidades en la unidad base. */
  deLineas(lineaIds: readonly string[]): Promise<Map<string, RenglonDePreparacion[]>>;
  agregar(preparacion: Preparacion, empresaId: string): Promise<void>;
  /** @returns cuántas dejaron de estar vigentes. */
  cerrarDeLaVenta(ventaId: string): Promise<number>;
}
