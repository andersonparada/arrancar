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
  /** La línea de la factura que corrige; solo cuando las líneas tienen distinto tratamiento del IVA. */
  lineaId?: string | null;
  /** La de la segunda persona, cuando la rebaja la pide. */
  autorizacionId?: string | null;
  /** Solo al pedirla: repetirla con la misma clave devuelve la misma nota. */
  claveDeIdempotencia?: string;
}

/** Lo que pasaría al pedirla: se enseña antes de confirmar. */
export interface RevisionDeNotaDeVentaDto {
  tipoDte: TipoDeNotaDeVenta;
  total: string;
  iva: string;
  avisos: string[];
  /** La rebaja la tiene que autorizar otra persona. */
  pideSegundaPersona: boolean;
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
  /** Rechazada que todavía pide repetirse o decir que no se va a repetir. */
  descartable: boolean;
  /** La SAT la rechazó después de certificada. */
  rechazadaPorLaSat: boolean;
}

export interface NotasDeLaVentaDto {
  /** Cabe pedir otra y quien pregunta puede. */
  puedeCrear: boolean;
  /** Por qué no cabe; nulo si cabe o si quien pregunta no puede pedirlas. */
  razonParaNo: string | null;
  tipoDeRebaja: TipoDeNotaDeVenta;
  conceptos: { id: string; nombre: string }[];
  /** Por nombre; vacías si la factura tiene un solo tratamiento del IVA y no hay que elegir. */
  lineasPorElegir: { id: string; nombre: string }[];
  /** El de la primera línea de la venta. */
  conceptoSugeridoId: string | null;
  /** El interés por mora que se puede cobrar con nota de débito; nulo si no hay o no puede documentarlo. */
  interesPendiente: string | null;
  notas: NotaDeVentaDto[];
}
