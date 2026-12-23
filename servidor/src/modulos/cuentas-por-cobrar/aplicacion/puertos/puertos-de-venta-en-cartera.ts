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
  cobrosDeLaVenta(ventaId: string): Promise<CobroDeVenta[]>;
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
  pagoDeVentaId: string | null;
}

export interface DatosDeAnulacionDeCobro {
  anuladoPor: string;
  motivo: string;
  fecha: string;
}

/** Un ajuste por diferencia menor que se anuló junto con su recibo, como estaba antes. */
export interface AjusteAnulado {
  id: string;
  documentoId: string;
  monto: string;
  fecha: string;
  motivo: string;
}

export interface CobrosAnulados {
  /** Los cargos que volvieron a deber. */
  cargoIds: string[];
  ajustes: AjusteAnulado[];
}

export interface AnulacionDeCobros {
  /** Los recibos del mismo pago que ese cobro, bloqueados; vacío si no existe. */
  delPago(cobroId: string): Promise<ReciboPorAnular[]>;
  /** Anula los recibos, suelta lo que abonaron y anula los ajustes que dependían de ellos. */
  anular(cobroIds: readonly string[], datos: DatosDeAnulacionDeCobro): Promise<CobrosAnulados>;
}
