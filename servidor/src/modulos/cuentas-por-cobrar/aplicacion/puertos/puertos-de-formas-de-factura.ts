import type { TipoDteDeUnaVenta } from '../../../core/contratos/libro-de-ventas-facturas-de-venta.contratos.js';

export interface FacturaQueSeVende {
  empresaId: string;
  tipoDte: TipoDteDeUnaVenta;
  localidadId: string;
}

/** La forma de venta interna de las ventas con factura: nadie la configura y se crea la primera vez que hace falta. */
export interface FormasDeFactura {
  /** @returns la forma de ese tipo de factura y localidad. */
  de(factura: FacturaQueSeVende): Promise<{ id: string; nombre: string }>;
}
