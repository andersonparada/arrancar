import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { LoPedido } from '../../dominio/pedido/lo-pedido.js';

export interface LecturaDeLoPedido {
  /** Nulo sin Órdenes de compra: Presupuestos queda como si no existieran. */
  leer(operador: Operador): Promise<LoPedido | null>;
}
