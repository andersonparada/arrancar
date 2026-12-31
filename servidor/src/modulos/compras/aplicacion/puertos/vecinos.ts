import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type {
  DatosParaEstimarUnaCompra,
  PedidoDeDatosParaEstimar,
} from '../../../core/contratos/libro-de-compras-estimacion.contratos.js';

/** Los regímenes, la tasa del IVA y el IDP: se le preguntan a quien sabe de impuestos. */
export interface DatosParaEstimarCompras {
  consultar(operador: Operador, pedido: PedidoDeDatosParaEstimar): Promise<DatosParaEstimarUnaCompra>;
}

export interface MonedasDeLaOrden {
  /** Los códigos de las monedas extranjeras que la cuenta puede usar (ninguna si no las maneja). */
  disponibles(operador: Operador): Promise<string[]>;
  /** El tipo oficial que rige en la fecha, como texto. @throws si no hay uno que sirva. */
  tipoOficial(moneda: string, fecha: string): Promise<string>;
}
