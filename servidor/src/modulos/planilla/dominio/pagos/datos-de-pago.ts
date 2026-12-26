/** Cómo se pagó: por banco (transferencia o cheque), con efectivo de un retiro, o en efectivo sin banco (P-5). */
export const FORMAS_DE_PAGO = ['transferencia', 'cheque', 'efectivo', 'efectivo_sin_banco'] as const;
export type FormaDePago = (typeof FORMAS_DE_PAGO)[number];

export type EstadoDelPago = 'vigente' | 'anulado';

/** Cómo constató la persona que recibió su efectivo: con su firma o con su huella (CT art. 27, D22-17). */
export const CONSTANCIAS = ['firma', 'huella'] as const;
export type ConstanciaDeEntrega = (typeof CONSTANCIAS)[number];

export type EstadoDelRetiro = 'abierto' | 'liquidado' | 'anulado';
export type FormaDeRetiro = 'cheque' | 'nota_de_debito';

/** Lo que hace falta de un recibo para pagarlo: su neto, de quién es y en qué estado de pago está. */
export interface ReciboPorPagar {
  reciboId: string;
  planillaId: string;
  estadoDeLaPlanilla: string;
  trabajadorId: string;
  nombreDelTrabajador: string;
  vigente: boolean;
  estadoDePago: 'pendiente' | 'pagado' | 'sin_pago';
  netoCentavos: number;
}

/** Un recibo dentro de un pago; `entregadoEn` y `constancia` solo existen cuando el efectivo ya se entregó. */
export interface ReciboDelPago {
  reciboId: string;
  trabajadorId: string;
  /** El tercero del trabajador (Terceros). */
  terceroId: string;
  montoCentavos: number;
  vigente: boolean;
  entregadoEn: string | null;
  entregadoPor: string | null;
  constancia: ConstanciaDeEntrega | null;
}

/** Un pago ya guardado, con sus recibos. */
export interface PagoDePlanilla {
  id: string;
  numero: number;
  anio: number;
  forma: FormaDePago;
  fecha: string;
  montoCentavos: number;
  movimientoId: string | null;
  retiroId: string | null;
  pagador: string | null;
  estado: EstadoDelPago;
  fechaDeAnulacion: string | null;
  motivoDeAnulacion: string | null;
  /** El día en que se entregó el efectivo, si no es `fecha` (la de los libros). Manda en el ISR y en la boleta. */
  fechaDeEntrega: string | null;
  reemplazaAId: string | null;
  corregidoEn: string | null;
  corregidoPor: string | null;
  motivoDeCorreccion: string | null;
  recibos: ReciboDelPago[];
}

/** Un retiro de efectivo ya guardado. */
/** A dónde va lo que falta de un retiro: se le cobra al custodio o se asume como pérdida (dictamen contable, CT-0d). */
export type DestinoDelFaltante = 'cuenta_por_cobrar_al_custodio' | 'perdida';

export interface RetiroDePlanilla {
  id: string;
  numero: number;
  anio: number;
  forma: FormaDeRetiro;
  movimientoId: string;
  custodio: string;
  custodioUsuarioId: string | null;
  /** Quien abrió el retiro (`creado_por`); no sale en el DTO. */
  creadoPor: string | null;
  fecha: string;
  montoCentavos: number;
  estado: EstadoDelRetiro;
  /** Lo que se depositó de vuelta al liquidar. */
  sobranteCentavos: number;
  faltanteCentavos: number;
  motivoDeFaltante: string | null;
  /** A dónde va el faltante; nulo sin faltante. */
  destinoDelFaltante: DestinoDelFaltante | null;
  /** El tercero del custodio a quien se le cobra el faltante; nulo con otro destino. */
  custodioTerceroId: string | null;
  movimientoDeDepositoId: string | null;
  fechaDeAnulacion: string | null;
  motivoDeAnulacion: string | null;
}
