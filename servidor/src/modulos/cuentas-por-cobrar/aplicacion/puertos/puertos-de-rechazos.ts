import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { Cobro } from '../../dominio/cobros/cobro.js';

/** Un ajuste o un cruce que se concedió por un cobro, tal como estaba antes de anularse (para la auditoría). */
export interface ConcesionDeUnCobro {
  id: string;
  cobroId: string | null;
  monto: string;
  fecha: string;
  motivo: string;
}

export interface ConcesionesAnuladas {
  ajustes: ConcesionDeUnCobro[];
  cruces: ConcesionDeUnCobro[];
}

export interface RechazoPorGuardar {
  cobroIds: readonly string[];
  fecha: string;
  motivo: string;
  movimientoDeRechazoId: string | null;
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
  /** Anula los ajustes de diferencia menor y los cruces vigentes de esos cobros y devuelve cómo estaban. */
  anularConcesiones(operador: Operador, rechazo: RechazoPorGuardar): Promise<ConcesionesAnuladas>;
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
