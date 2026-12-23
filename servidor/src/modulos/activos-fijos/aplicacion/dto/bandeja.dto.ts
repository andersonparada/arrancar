/** Filtros de la bandeja «Por capitalizar»; todos son opcionales. */
export interface FiltrosDeBandeja {
  /** Primer día de un período (`aaaa-mm-dd`) o más. */
  desde?: string;
  hasta?: string;
  proveedorId?: string;
  conceptoId?: string;
  /** Con o sin clase o activo propuesto. */
  conPropuesta?: boolean;
}

/** Una línea del libro con costo por capitalizar. Los montos van en texto con dos decimales; la nota de crédito, negativa. */
export interface LineaDeBandejaDto {
  lineaId: string;
  documentoId: string;
  numeroDeLinea: number;
  tipoDeDocumento: string;
  documento: string;
  fechaEmision: string;
  proveedorNombre: string;
  conceptoId: string;
  conceptoNombre: string;
  descripcion: string | null;
  tipoDeLinea: 'bien' | 'servicio';
  costo: string;
  capitalizado: string;
  pendiente: string;
  claseSugeridaId: string | null;
  claseSugeridaNombre: string | null;
  /** El costo no llega al umbral de la empresa: se propone descartar o registrar como bien de control (D5). */
  bajoElUmbral: boolean;
  /** El documento es anterior a la fecha de inicio: si el bien ya estaba en el balance de apertura, va como saldo inicial. */
  anteriorALaFechaDeInicio: boolean;
  /**
   * En una nota de crédito sin marca que todavía no llega a su fecha de efecto: desde cuándo se puede aplicar a un
   * activo (`aaaa-mm-dd`). Nulo si ya se puede.
   */
  aplicableAActivoDesde: string | null;
  /** En una nota de crédito: el activo que más costo capitalizado tiene de su factura. */
  activoSugeridoId: string | null;
  activoSugeridoCodigo: string | null;
}

export interface BandejaDto {
  /** El umbral de la empresa en quetzales, o `null` si no tiene. */
  umbral: string | null;
  /** El inicio de la empresa (`aaaa-mm-dd`), para los textos de las compras anteriores; nulo si no lo tiene. */
  fechaDeInicio: string | null;
  lineas: LineaDeBandejaDto[];
}

/** Los avisos de descartar una línea (R-3: la marca del libro no se corrige) o de devolverla. */
export interface DescarteDto {
  lineaId: string;
  avisos: string[];
}

/** Lo que la ventana de descarte necesita para una línea. */
export interface PropuestaDeGastoDto {
  /** La compra es anterior al inicio de la empresa: hay que decir por qué se descarta. */
  pideCausa: boolean;
  causaPropuesta: 'saldos_iniciales' | 'gasto' | null;
  /** Hay que decir a qué gasto va (salvo con «ya está en los saldos iniciales»). */
  pideConcepto: boolean;
  conceptoPropuestoId: string | null;
  conceptos: { id: string; nombre: string }[];
}

/** Una salida de la puente a la que le falta la causa o el concepto de gasto. Los montos, en texto. */
export interface PorCompletarDto {
  descartes: {
    descarteId: string;
    lineaId: string;
    documento: string;
    numeroDeLinea: number;
    fechaEmision: string;
    monto: string;
    motivo: string;
    pideCausa: boolean;
    causaPropuesta: 'saldos_iniciales' | 'gasto' | null;
    conceptoPropuestoId: string | null;
  }[];
  costos: {
    costoId: string;
    activoId: string;
    codigoDelActivo: string;
    fecha: string;
    monto: string;
    conceptoPropuestoId: string | null;
  }[];
  conceptos: { id: string; nombre: string }[];
}
