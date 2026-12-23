/** Un recibo con dinero a favor del cliente. */
export interface ReciboConSaldoDto {
  cobroId: string;
  numeroImpreso: string | null;
  fecha: string;
  forma: string;
  medio: string | null;
  /** Recibo de pago de una venta de control: paga cargos fiscales solo con un cruce. */
  deControl: boolean;
  /** Devolverlo pide la autorización de una persona distinta de quien lo cobró (cobro directo). */
  pideSegundaPersona: boolean;
  /** Recibo directo en efectivo sin depositar: de él se puede devolver en efectivo aun con Bancos o caja. */
  efectivoPorDepositar: boolean;
  /** «Anticipo del pedido <número>»: no se puede usar hasta entregarlo o anularlo. */
  reservadoPara: string | null;
  libre: string;
}

/** Una nota de crédito o de abono con saldo sin aplicar. */
export interface NotaConSaldoDto {
  abonoId: string;
  documento: string;
  fecha: string;
  libre: string;
}

export interface SaldoAFavorDto {
  clienteId: string;
  total: string;
  recibos: ReciboConSaldoDto[];
  notas: NotaConSaldoDto[];
}
