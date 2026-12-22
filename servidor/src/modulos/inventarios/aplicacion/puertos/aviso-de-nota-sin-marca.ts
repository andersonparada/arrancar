import type { Operador } from '../../../core/compartido/aplicacion/operador.js';

/** Si a esta empresa se le avisa de las notas de crédito que rebajaron el gasto y no el inventario. */
export interface PoliticaDeNotaSinMarca {
  /** Solo con Contabilidad activa y la variable `inventarios.recepciones.avisar_nota_sin_marca` encendida. */
  avisa(operador: Operador): Promise<boolean>;
}
