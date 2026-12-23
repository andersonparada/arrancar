import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { Cobro } from '../../dominio/cobros/cobro.js';

export interface RechazoPorGuardar {
  cobroIds: readonly string[];
  fecha: string;
  motivo: string;
  movimientoDeRechazoId: string | null;
  /** Con el turno abierto, quien rechaza declaró que el cheque ya había salido de la caja. */
  declaroQueSalioDeLaCaja: boolean;
}

export interface RepositorioDeRechazos {
  /** El cobro y los demás de su mismo pago, con las filas bloqueadas para este caso de uso; vacío si no existe. */
  bloquearElPago(cobroId: string): Promise<Cobro[]>;
  /** Hay una devolución vigente de lo que sobró de alguno de esos cobros. */
  tienenDevoluciones(cobroIds: readonly string[]): Promise<boolean>;
  /** Los cargos que esos cobros pagan hoy, sin repetir. */
  cargosPagados(cobroIds: readonly string[]): Promise<string[]>;
  /**
   * Deja los cobros `rechazado` y sus aplicaciones de dinero sin vigencia, con la misma hora (así el recibo entregado
   * las sigue mostrando). Las retenciones aplicadas se quedan (V-7).
   */
  rechazar(operador: Operador, rechazo: RechazoPorGuardar): Promise<void>;
  /**
   * El responsable del turno del recibo si sigue abierto; nulo si el cheque no es de la caja o el turno ya cerró. No
   * compara montos ni los muestra: quien no ve esa caja también debe poder preguntar.
   */
  responsableDelTurnoConElCheque(cobroIds: readonly string[]): Promise<string | null>;
  /** La venta cuyo pago originó el recibo; nulo si no viene de una venta. */
  ventaDe(cobroId: string): Promise<string | null>;
}

export interface DebitoPorRegistrar {
  /** El recibo por el que se pidió el rechazo: Bancos lo guarda como el origen del movimiento. */
  cobroId: string;
  cuentaBancariaId: string;
  fecha: string;
  montoCentavos: number;
  beneficiario: string;
  referencia: string | null;
}

/** La orden a Bancos del débito «Cheque rechazado» y la lectura de la cuenta donde había entrado el cheque. */
export interface BancoDelRechazo {
  /** La cuenta bancaria del movimiento; `null` si no existe en la empresa. */
  cuentaDelMovimiento(movimientoId: string): Promise<string | null>;
  /** @throws BancosNoDisponible si el módulo no está activo. */
  registrarDebito(operador: Operador, debito: DebitoPorRegistrar): Promise<{ movimientoId: string }>;
}
