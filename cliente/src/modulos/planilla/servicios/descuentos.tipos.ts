import type { AvisoDePago } from './pagos.tipos';

export const CLASES_DE_DESCUENTO = [
  'embargo_alimentos',
  'embargo_comun',
  'anticipo',
  'deuda_con_el_patrono',
  'prestamo_de_tercero',
  'cuota_sindical',
  'otro_voluntario',
] as const;
export const FORMAS_DE_DESCUENTO = ['cuota', 'porcentaje', 'monto_mensual'] as const;
export const ESTADOS_DE_DESCUENTO = ['vigente', 'por_pagar', 'terminado', 'anulado'] as const;
export const FORMAS_DE_PAGO_DE_ANTICIPO = ['transferencia', 'cheque', 'efectivo_sin_banco'] as const;

/** Cómo la orden manda retener un embargo del finiquito (PL-8f); se lee de la orden, no se propone. */
export const MEDIDAS_EN_LA_LIQUIDACION = [
  'no_alcanza',
  'porcentaje_de_la_orden',
  'hasta_el_limite',
  'monto_ordenado',
] as const;

export type ClaseDeDescuento = (typeof CLASES_DE_DESCUENTO)[number];
export type FormaDeDescuento = (typeof FORMAS_DE_DESCUENTO)[number];
export type EstadoDeDescuento = (typeof ESTADOS_DE_DESCUENTO)[number];
export type FormaDePagoDeAnticipo = (typeof FORMAS_DE_PAGO_DE_ANTICIPO)[number];
export type MedidaEnLaLiquidacion = (typeof MEDIDAS_EN_LA_LIQUIDACION)[number];

/** Un descuento programado como lo manda el servidor; sin ver montos, el dinero llega en `null`. */
export interface Descuento {
  id: string;
  trabajadorId: string;
  conceptoId: string;
  clase: ClaseDeDescuento;
  forma: FormaDeDescuento;
  cuota: string | null;
  porcentaje: string | null;
  montoTotal: string | null;
  /** Lo descontado en planillas. */
  descontado: string | null;
  /** Lo que falta: el monto total menos lo descontado. */
  saldo: string | null;
  fechaDeInicio: string;
  juzgado: string | null;
  expediente: string | null;
  fechaDeNotificacion: string | null;
  beneficiarioTerceroId: string | null;
  autorizacionEscrita: boolean;
  alcanzaAguinaldoYBono14: boolean;
  incluyeBonificacion: boolean;
  alimentosAtrasadosDesde: string | null;
  /** Solo los embargos: cómo se retiene en el finiquito. */
  enLaLiquidacion: MedidaEnLaLiquidacion | null;
  montoEnLaLiquidacion: string | null;
  alcanzaIndemnizacion: boolean;
  estado: EstadoDeDescuento;
  /** Por qué terminó una planilla aprobada: cubrió su monto total o acabó la relación laboral (embargos). */
  terminadoPor: 'cubierto' | 'fin_de_la_relacion' | null;
  motivo: string | null;
  formaDePago: FormaDePagoDeAnticipo | null;
  fechaDePago: string | null;
  pagador: string | null;
  registradoPor: string | null;
  pagadoPor: string | null;
}

/** Lo que se escribe de un descuento; el dinero va como texto. */
export interface DatosDeDescuento {
  trabajadorId: string;
  clase: ClaseDeDescuento;
  forma: FormaDeDescuento;
  cuota: string | null;
  porcentaje: string | null;
  montoTotal: string | null;
  fechaDeInicio: string;
  juzgado: string | null;
  expediente: string | null;
  fechaDeNotificacion: string | null;
  beneficiarioTerceroId: string | null;
  autorizacionEscrita: boolean;
  alcanzaAguinaldoYBono14: boolean;
  incluyeBonificacion: boolean;
  alimentosAtrasadosDesde: string | null;
  enLaLiquidacion: MedidaEnLaLiquidacion | null;
  montoEnLaLiquidacion: string | null;
  alcanzaIndemnizacion: boolean;
}

/** Cómo sale el dinero de un anticipo; Bancos pone el resto. */
export interface DatosDePagoDeAnticipo {
  fecha: string | null;
  forma: FormaDePagoDeAnticipo;
  cuentaBancariaId: string | null;
  chequeraId: string | null;
  referencia: string | null;
  pagador: string | null;
  /** Para que repetir el envío no pague dos veces. */
  claveDeIdempotencia: string;
}

/** Un anticipo y su pago, o solo el anticipo por pagar (`sinPago`) para que otra persona lo pague. */
export interface DatosDeAnticipo extends Omit<DatosDePagoDeAnticipo, 'forma'> {
  /** Sin forma de pago el anticipo queda por pagar y lo entrega otra persona. */
  forma?: FormaDePagoDeAnticipo;
  trabajadorId: string;
  monto: string;
  cuota: string | null;
  porcentaje: string | null;
  autorizacionEscrita: boolean;
  motivo: string | null;
}

/** Lo que responde registrar o pagar un anticipo: el descuento y lo que conviene avisar sin bloquear. */
export interface ResultadoDeAnticipo {
  descuento: Descuento;
  avisos: AvisoDePago[];
  advertencias: AvisoDePago[];
}

/** Lo que responde corregir, terminar o anular: el descuento y las advertencias (condonación, por ejemplo). */
export type DescuentoConAdvertencias = Descuento & { advertencias?: AvisoDePago[] };

export interface FiltroDeDescuentos {
  trabajadorId?: string;
  clase?: ClaseDeDescuento;
  estado?: EstadoDeDescuento;
}
