/** La deuda de un proveedor en una moneda extranjera, en esa moneda. */
export interface SaldoDelProveedorEnMoneda {
  moneda: string;
  porPagar: string;
  vencido: string;
  comprometido: string;
  disponible: string;
  vencidoComprometido: string;
  cargosConSaldo: number;
  saldosDeudores: string;
}
