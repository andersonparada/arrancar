import type { AjusteAVariacion } from './aplicaciones.js';

/** Un ajuste de división que está en variación y que la reapertura de su ciclo nuevo devuelve. */
export interface AjustePorDevolver {
  ajusteId: string;
  /** La del ajuste; con ese período cerrado, la devolución va al primer día abierto. */
  fecha: string;
}

/** Un ajuste que la devolución creó, con el insumo cuyo recálculo lo causó. */
export interface AjusteDevuelto extends AjusteAVariacion {
  articuloId: string;
}

/** Lo que vuelve de la variación a un ciclo que se reabre (CU-CT-b, ajuste (b)). */
export interface DevolucionesDeVariacion {
  /** Los `a_variacion` sin devolver de las divisiones de las que salió el ciclo. */
  pendientesDe(cicloId: string): Promise<AjustePorDevolver[]>;
  /**
   * Devuelve el ajuste a su ciclo nuevo, que ya está abierto, y regulariza la cadena de ciclos que salieron de él.
   * @returns los ajustes creados, en orden; vacío si ya se había devuelto.
   */
  devolver(ajusteId: string, fecha: string): Promise<AjusteDevuelto[]>;
}
