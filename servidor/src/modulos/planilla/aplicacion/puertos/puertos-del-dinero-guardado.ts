import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type {
  DocumentoPagadoConLoGuardado,
  PagoEnEfectivoAnulado,
  PagoPorRevisar,
  ReposicionDeSalida,
  RevisionDelPago,
  SalidaParaPlanilla,
} from '../../../core/contratos/planilla-dinero-guardado.contratos.js';

/** El efectivo de las ventas que todavía no fue al banco, visto desde Planilla. */
export interface DineroGuardadoDeVentas {
  /** @throws DineroGuardadoNoDisponible si la cuenta no lo tiene. */
  exigirDisponible(operador: Operador): Promise<void>;
  /**
   * El turno de quien mueve ese dinero: se pide con las filas de Planilla ya bloqueadas y antes de publicar nada. Sin
   * quien lo guarde, no hace nada.
   */
  tomarTurno(operador: Operador): Promise<void>;
  /** Va de último en el pago: si no se puede sacar, no queda nada. */
  sacar(operador: Operador, salida: SalidaParaPlanilla): Promise<void>;
  /** Si ese pago o anticipo sigue saliendo de ahí. Con quien lo guarda apagado, no. */
  salioDeAhi(operador: Operador, documento: DocumentoPagadoConLoGuardado): Promise<boolean>;
  /** Quien guardó la salida la anula o la corrige; si el pago no salió de ahí, no pasa nada. */
  pagoAnulado(operador: Operador, anulado: PagoEnEfectivoAnulado): Promise<void>;
  revisar(operador: Operador, pago: PagoPorRevisar): Promise<RevisionDelPago>;
  /** Va de último: anula la salida anterior con su fecha y saca la nueva con la suya. */
  reponer(operador: Operador, reposicion: ReposicionDeSalida): Promise<void>;
}
