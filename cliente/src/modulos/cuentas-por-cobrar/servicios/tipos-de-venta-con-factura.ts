import type { PagoPedido, CondicionDeVenta, LineaPedida } from './ventas.api';

/** Las facturas que se pueden registrar desde una venta. */
export type TipoDeFactura = 'FACT' | 'FCAM' | 'FPEQ' | 'FCAP' | 'FARP' | 'FCRP' | 'FPEC' | 'FCPC';

/** `fel_anulada_en_la_sat` deja la factura ocupada; `error_de_captura` permite registrarla de nuevo. */
export type CausaDeAnulacionDeFactura = 'fel_anulada_en_la_sat' | 'error_de_captura';

/** La factura de una venta formal, como la devuelve el servidor. */
export interface FacturaDeVenta {
  tipoDte: string;
  serie: string;
  numero: string;
  autorizacion: string;
  fechaDeEmision: string;
  verificacion: string;
  estadoSat: 'vigente' | 'anulado';
}

/** La venta de una factura hecha en otro sistema: aquí sí viaja el precio, porque la factura ya lo dice. */
export interface VentaConFacturaPedida {
  cajaId: string;
  claveDeIdempotencia: string;
  clienteId: string;
  localidadId: string;
  tipoDte: TipoDeFactura;
  serie: string;
  numero: string;
  autorizacion: string;
  fechaDeEmision: string;
  total: string;
  lineas: (LineaPedida & { precioUnitario: string })[];
  pagos: PagoPedido[];
  condicion: CondicionDeVenta;
  autorizacionDeLimiteId?: string | null;
  autorizacionDeCobroDirectoId?: string | null;
}
