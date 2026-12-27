export type EstadoDeVenta = 'vigente' | 'anulada';

/** Lo que se le pide a la lista de ventas; lo que no va es «todo». */
export interface ConsultaDeVentas {
  pagina: number;
  limite: number;
  desde?: string;
  hasta?: string;
  numero?: string;
  cliente?: string;
  estado?: EstadoDeVenta;
}

export interface VentaEnLista {
  id: string;
  fecha: string;
  /** Serie y número de la factura; sin ella, el número del comprobante. */
  numero: string;
  conFactura: boolean;
  nombreDelCliente: string;
  total: string;
  /** Lo devuelto y todavía vigente. */
  devuelto?: string;
  neto?: string;
  estado: EstadoDeVenta;
  entrega: 'entregada' | 'pendiente';
}

export interface PaginaDeVentas {
  filas: VentaEnLista[];
  total: number;
}
