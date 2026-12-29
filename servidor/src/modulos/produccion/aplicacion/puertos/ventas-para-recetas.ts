import type { Operador } from '../../../core/compartido/aplicacion/operador.js';

export interface VentasParaRecetas {
  /** Si la cuenta puede vender: solo entonces se ofrece hacer algo «al momento de venderlo». */
  estaActivo(operador: Operador): Promise<boolean>;
  /**
   * Cambia cómo descargan los productos de ese artículo, si quien opera puede editarlos (`aplicar`).
   * @returns sus nombres: los que cambiaron o los que faltan; ninguno si no se venden.
   */
  cambiarDescarga(
    operador: Operador,
    cambio: { articuloId: string; descarga: 'existencia' | 'receta'; aplicar: boolean },
  ): Promise<string[]>;
}
