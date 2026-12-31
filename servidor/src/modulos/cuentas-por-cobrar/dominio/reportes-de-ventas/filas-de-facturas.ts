/** Una factura o nota que el certificador certificó en el período. */
export interface CertificacionLeida {
  certificadaEl: string;
  fechaDeLaVenta: string;
  /** Desde que se guardó la venta hasta que quedó certificada. */
  segundos: number;
  documento: string;
  factura: string;
  venta: string;
  caja: string;
  usuarioId: string;
  usuario: string | null;
  estado: string;
}

export type EstadoDeAnulacionLeido = 'en_tramite' | 'por_completar' | 'hecho' | 'rechazado' | 'sin_certificar';

/** La anulación de una venta con certificador: pedida a la SAT, o hecha antes de que su factura saliera. */
export interface AnulacionLeida {
  pedidaEl: string;
  pedidaEn: string;
  fechaDeLaVenta: string;
  /** Desde que se guardó la venta hasta que se pidió anular. */
  segundos: number;
  venta: string;
  factura: string | null;
  cajaId: string;
  caja: string;
  vendio: string | null;
  usuarioId: string;
  usuario: string | null;
  autorizo: string | null;
  autoaprobada: boolean | null;
  estado: EstadoDeAnulacionLeido;
  motivo: string;
  totalCentavos: number;
}
