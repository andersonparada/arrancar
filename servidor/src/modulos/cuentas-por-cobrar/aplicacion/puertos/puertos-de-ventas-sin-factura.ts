/** Lo entregado a un cliente desde una forma con certificador que sigue sin factura y sin pagar. */
export interface SaldoPorFacturar {
  clienteId: string;
  nombreDelCliente: string;
  montoCentavos: number;
}

export interface VentasSinFactura {
  /**
   * Lo que cada cliente debía, a esa fecha, de ventas entregadas y todavía sin factura. `null` si la empresa nunca ha
   * tenido formas con certificador: no hay nada que informar ni que nombrar.
   */
  porFacturarAl(fecha: string): Promise<SaldoPorFacturar[] | null>;
}
