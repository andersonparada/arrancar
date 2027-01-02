/** La factura del Libro de ventas con la que se ligó una venta anotada sin factura (VCJ-9). */
export interface FacturaLigadaDto {
  documentoId: string;
  serie: string | null;
  numero: string;
  fecha: string;
  /** Es la factura de las ventas pequeñas del día. */
  delDia: boolean;
  /** Se registró con su mes ya cerrado en Contabilidad: dónde quedó la partida; `null` si no fue así. */
  partidaEn: string | null;
}

/** Una venta que cubre una factura ligada. */
export interface VentaCubiertaDto {
  ventaId: string;
  numero: string;
  /** El día de la entrega. */
  fecha: string;
  total: string;
}
