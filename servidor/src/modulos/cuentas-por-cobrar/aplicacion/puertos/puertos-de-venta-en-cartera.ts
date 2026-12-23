/** El cargo que una venta deja en la cartera: el comprobante interno de la venta de control. */
export interface CargoDeVenta {
  ventaId: string;
  clienteId: string;
  /** El número impreso de la venta. */
  numero: string;
  fechaEmision: string;
  vencimiento: string;
  totalCentavos: number;
}

/** Un recibo que nació de la venta (su pago inicial o el anticipo de un pedido). */
export interface CobroDeVenta {
  cobroId: string;
  numeroImpreso: string | null;
  estado: 'vigente' | 'anulado' | 'rechazado';
  montoCentavos: number;
}

export interface VentasEnCartera {
  /** Ordena a dos ventas a la vez del mismo cliente, para que no pasen juntas su límite. */
  bloquearCredito(clienteId: string): Promise<void>;
  /** Guarda el cargo y liga la venta a él. @returns su id. */
  agregarCargo(cargo: CargoDeVenta): Promise<string>;
  /** Los recibos que nacieron de la venta, en la caja o en la venta directa. */
  cobrosDeLaVenta(ventaId: string): Promise<CobroDeVenta[]>;
  /** Los mismos, bloqueados en orden de id antes de anular la venta o entregar el pedido. */
  bloquearCobros(ventaId: string): Promise<CobroDeVenta[]>;
  anularCargo(cargoId: string, anulacion: { anuladoPor: string; motivo: string }): Promise<void>;
  /**
   * Lo que cuelga del cargo y de esos recibos y no nació de la venta (otros abonos, notas, castigos, ajustes o el
   * anticipo aplicado a otra deuda), como texto para el mensaje.
   */
  movimientosAjenos(venta: { cargoId: string | null; cobroIds: readonly string[] }): Promise<string[]>;
}

/** Un recibo con lo que hace falta para anularlo. */
export interface ReciboPorAnular {
  cobroId: string;
  clienteId: string;
  numeroImpreso: string | null;
  estado: 'vigente' | 'anulado' | 'rechazado';
  montoCentavos: number;
  movimientoDeCajaId: string | null;
  /** La venta de la que nació: ese recibo se anula anulando la venta. */
  ventaId: string | null;
}

export interface RecibosDelPago {
  /** Los recibos del mismo pago que ese cobro, bloqueados en orden de id; vacío si no existe. */
  delPago(cobroId: string): Promise<ReciboPorAnular[]>;
}
