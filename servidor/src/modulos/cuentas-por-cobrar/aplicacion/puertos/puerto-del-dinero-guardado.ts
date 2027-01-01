/** El dinero cobrado sin caja que sigue guardado (CXC-DG-A): no se guarda, se suma de cada hecho y su reversa. */
export type MedioGuardado = 'efectivo' | 'cheque';

type ConceptoDeAjuste = 'faltante' | 'sobrante' | 'saldo_inicial' | 'dinero_del_dueno';

export type ConceptoDelDinero =
  | 'recibo'
  | 'recibo_anulado'
  | 'venta'
  | 'venta_anulada'
  | 'devolucion'
  | 'devolucion_anulada'
  | 'deposito'
  | 'deposito_anulado'
  | 'salida'
  | 'salida_anulada'
  | 'entrada'
  | 'entrada_anulada'
  | ConceptoDeAjuste
  | `${ConceptoDeAjuste}_anulado`;

export interface RenglonPorConcepto {
  concepto: ConceptoDelDinero;
  medio: MedioGuardado;
  centavos: number;
}

export interface SaldosDelDinero {
  efectivoCentavos: number;
  chequesCentavos: number;
}

/**
 * Las sumas del dinero guardado. No conoce permisos: los cuida cada ruta. Quien va a bajar el saldo toma antes el
 * candado (`bajandoElDinero`) y lee ya con él puesto.
 */
export interface DineroGuardado {
  saldosAl(fecha: string): Promise<SaldosDelDinero>;
  /** Lo que entró y salió en el período, con su signo. */
  porConcepto(rango: { desde: string; hasta: string }): Promise<RenglonPorConcepto[]>;
  /** El menor saldo de efectivo al final de cada día entre las dos fechas, incluidas; puede ser negativo. */
  menorSaldo(desde: string, hasta: string, sinPagoDeCompraId?: string): Promise<number>;
  /** Si hubo algún movimiento hasta la fecha y no es anterior al conteo que fijó el saldo inicial. */
  seLlevaAl(fecha: string): Promise<boolean>;
  /** Si la fecha es anterior al conteo que fijó el saldo inicial. */
  antesDelPrimerConteo(fecha: string): Promise<boolean>;
  /**
   * Las ventas de contado en efectivo menos lo devuelto por anulaciones, por día hasta la fecha y del más nuevo al más
   * antiguo. Un día en que se devolvió más de lo que se vendió sale en negativo.
   */
  ventasEnEfectivoPorDia(hasta: string): Promise<Array<{ fecha: string; centavos: number }>>;
  /** El efectivo guardado al día menos el de los recibos que ese día seguían sin depositar. */
  restoAl(fecha: string): Promise<number>;
  /** El resto de cada día posterior que tiene un depósito vigente con dinero sin recibo, ya restado ese depósito. */
  restosDeDepositosPosteriores(fecha: string): Promise<number[]>;
}
