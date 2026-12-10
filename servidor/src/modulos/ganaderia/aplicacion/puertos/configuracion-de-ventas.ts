import type { Operador } from '../../../core/compartido/aplicacion/operador.js';

/** Lo que Ganadería lee de su configuración sobre las ventas de ganado. */
export interface ConfiguracionDeVentas {
  /** Días después de la venta en que la que sigue sin documento pasa a rojo (`ganaderia.ventas.dias_para_ligar_documento`). */
  diasParaLigarDocumento(operador: Operador): Promise<number>;
}
