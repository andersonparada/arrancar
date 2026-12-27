/** Lo que se escoge para encontrar una venta; lo que falta es «todo». */
export interface FiltroDeVentas {
  desde?: string;
  hasta?: string;
  /** Parte del número que se ve: el del comprobante o la serie y el número de la factura. */
  numero?: string;
  /** Parte del nombre del cliente. */
  cliente?: string;
  estado?: 'vigente' | 'anulada';
}

export interface PaginacionDeVentas {
  pagina: number;
  limite: number;
}

/** Una venta en la lista: lo justo para reconocerla y abrir su ficha. */
export interface VentaEnListaDto {
  id: string;
  fecha: string;
  /** Serie y número de la factura; sin ella, el número del comprobante. */
  numero: string;
  conFactura: boolean;
  nombreDelCliente: string;
  total: string;
  /** Lo devuelto y todavía vigente, y lo que queda de la venta. */
  devuelto: string;
  neto: string;
  estado: 'vigente' | 'anulada';
  entrega: 'entregada' | 'pendiente';
}

export interface PaginaDeVentasDto {
  filas: VentaEnListaDto[];
  total: number;
}
