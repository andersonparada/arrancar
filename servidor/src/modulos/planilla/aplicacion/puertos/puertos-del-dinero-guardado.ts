import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type {
  PagoEnEfectivoAnulado,
  SalidaParaPlanilla,
} from '../../../core/contratos/planilla-dinero-guardado.contratos.js';

/** El efectivo de las ventas que todavía no fue al banco, visto desde Planilla. */
export interface DineroGuardadoDeVentas {
  /** @throws DineroGuardadoNoDisponible si la cuenta no lo tiene. */
  exigirDisponible(operador: Operador): Promise<void>;
  /** Va de último en el pago: si no se puede sacar, no queda nada. */
  sacar(operador: Operador, salida: SalidaParaPlanilla): Promise<void>;
  /** Quien guardó la salida la anula o la corrige; si el pago no salió de ahí, no pasa nada. */
  pagoAnulado(operador: Operador, anulado: PagoEnEfectivoAnulado): Promise<void>;
}
