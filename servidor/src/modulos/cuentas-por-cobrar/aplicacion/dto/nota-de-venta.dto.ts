import type { ClaseDeNotaDeVenta, EstadoDeNotaDeVenta, TipoDeNotaDeVenta } from '../../dominio/nota-de-venta.js';

export interface PedidoDeNotaDeVenta {
  ventaId: string;
  clase: ClaseDeNotaDeVenta;
  conceptoDeIngresoId: string;
  /** Con el IVA incluido, como «12.50». */
  monto: string;
  motivo: string;
  /** La nota cobra el interés por mora de la venta. */
  interes: boolean;
}

/** Lo que pasaría al pedirla: se enseña antes de confirmar. */
export interface RevisionDeNotaDeVentaDto {
  tipoDte: TipoDeNotaDeVenta;
  total: string;
  iva: string;
  avisos: string[];
}

export interface NotaDeVentaDto {
  id: string;
  clase: ClaseDeNotaDeVenta;
  tipoDte: TipoDeNotaDeVenta;
  monto: string;
  motivo: string;
  interes: boolean;
  estado: EstadoDeNotaDeVenta;
  rechazo: string | null;
  /** «serie-número»; nulo mientras no está certificada. */
  documento: string | null;
  tienePdf: boolean;
  tieneXml: boolean;
}

export interface NotasDeLaVentaDto {
  /** Cabe pedir otra y quien pregunta puede. */
  puedeCrear: boolean;
  /** Por qué no cabe; nulo si cabe o si quien pregunta no puede pedirlas. */
  razonParaNo: string | null;
  tipoDeRebaja: TipoDeNotaDeVenta;
  conceptos: { id: string; nombre: string }[];
  /** El de la primera línea de la venta. */
  conceptoSugeridoId: string | null;
  /** El interés por mora que se puede cobrar con nota de débito; nulo si no hay o no puede documentarlo. */
  interesPendiente: string | null;
  notas: NotaDeVentaDto[];
}
