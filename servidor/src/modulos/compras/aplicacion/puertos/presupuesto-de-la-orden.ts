import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { ConsultaDeDisponible, RubroExcedido } from '../../../core/contratos/presupuestos-pedido.contratos.js';

export interface PresupuestoDeLaOrden {
  /** Vacío sin Presupuestos. */
  excedidos(operador: Operador, consulta: ConsultaDeDisponible): Promise<RubroExcedido[]>;
}
