/** Lo que se lee de Bancos (infraestructura, sin orden) de un movimiento de un pago. */
export interface MovimientosDePagos {
  /** Deja bloqueado el movimiento de Bancos (solo lectura para bloquear): se bloquea antes que el retiro. */
  bloquear(movimientoId: string): Promise<void>;
  /** Si el movimiento ya está conciliado (el banco lo pagó); `false` si no existe. */
  estaConciliado(movimientoId: string): Promise<boolean>;
  /** La fecha de un movimiento, p. ej. la del inverso con que Bancos anuló el cheque; `null` si no existe. */
  fechaDe(movimientoId: string): Promise<string | null>;
  /** Cuenta, número del cheque o de la nota y beneficiario de cada movimiento, para mostrar el pago. */
  datosDe(movimientoId: string): Promise<DatosDelMovimiento | null>;
  /** Lo que la ficha del pago muestra de su cheque o nota: cuenta, tipo, número, fecha y si está conciliado o anulado. */
  fichaDe(movimientoId: string): Promise<FichaDelMovimiento | null>;
}

export interface FichaDelMovimiento {
  cuentaBancariaId: string;
  cuentaBancariaNombre: string;
  tipo: 'cheque' | 'nota_de_debito' | 'nota_de_credito';
  /** El número del cheque o el de la nota. */
  numero: number;
  fecha: string;
  conciliado: boolean;
  /** Anulado o revertido en Bancos. */
  anulado: boolean;
}

export interface DatosDelMovimiento {
  cuentaBancariaId: string;
  /** El número del cheque o el de la nota. */
  numero: number;
  beneficiario: string | null;
}
