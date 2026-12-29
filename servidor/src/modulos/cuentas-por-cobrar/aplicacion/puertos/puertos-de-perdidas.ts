import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { OrdenesEntreModulos } from '../../../core/contratos/mediador.contratos.js';

export type PerdidaPorRegistrar = Omit<
  OrdenesEntreModulos['inventarios.registrar_perdida_de_devolucion']['datos'],
  'modulo'
>;

/** Las órdenes a Inventarios por lo devuelto que se perdió (PRO-4b). */
export interface OrdenesDePerdidas {
  /** @returns los avisos para quien devuelve. @throws RequiereInventarios, FaltaPermisoParaReclasificar. */
  registrar(operador: Operador, perdida: PerdidaPorRegistrar): Promise<string[]>;
  /** Al anular la devolución; los orígenes sin ajuste se ignoran. */
  anular(operador: Operador, pedido: { origenes: string[]; motivo: string }): Promise<void>;
}
