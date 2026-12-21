import type { Naturaleza } from './naturalezas.js';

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
/** Cómo se mide una orden de embargo en el finiquito (PL-8f, §23.5): lo dice la orden, nunca se propone una. */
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

/** La naturaleza que debe tener el concepto de cada clase de descuento (`docs/modulos/diseno-planilla.md` §3.10). */
export const NATURALEZA_DE_CLASE: Readonly<Record<ClaseDeDescuento, Naturaleza>> = {
  embargo_alimentos: 'embargo_alimentos',
  embargo_comun: 'embargo_judicial',
  anticipo: 'anticipo',
  deuda_con_el_patrono: 'anticipo',
  prestamo_de_tercero: 'prestamo_de_tercero',
  cuota_sindical: 'cuota_sindical',
  otro_voluntario: 'otro_descuento_voluntario',
};

export const esEmbargo = (clase: ClaseDeDescuento): boolean =>
  clase === 'embargo_alimentos' || clase === 'embargo_comun';

/** Los descuentos voluntarios exigen la autorización escrita del trabajador (CT art. 61). */
export const esVoluntario = (clase: ClaseDeDescuento): boolean =>
  clase === 'prestamo_de_tercero' || clase === 'cuota_sindical' || clase === 'otro_voluntario';

/** El pago de un anticipo: cómo salió el dinero. Sin él (un anticipo entregado antes de usar Arrancar) el anticipo no lo registra. */
export interface PagoDeAnticipo {
  forma: FormaDePagoDeAnticipo;
  fecha: string;
  /** El cheque o la nota de débito de Bancos (transferencia y cheque). */
  movimientoId: string | null;
  /** Quien entregó el efectivo, en texto, cuando no hay banco. */
  pagador: string | null;
  /** El usuario que pagó el anticipo; `null` en los pagos anotados antes de existir este dato. */
  pagadoPor: string | null;
}

/**
 * Lo que se escribe de un descuento programado (§5.18 y §23.3). El dinero va en centavos. `cuotaCentavos` es la cuota
 * fija de cada planilla (`cuota`) o el tope por mes calendario (`monto_mensual`); `porcentaje`, el porcentaje de la base
 * embargable (`porcentaje`).
 */
export interface DatosDeDescuento {
  trabajadorId: string;
  conceptoId: string;
  clase: ClaseDeDescuento;
  forma: FormaDeDescuento;
  cuotaCentavos: number | null;
  porcentaje: string | null;
  montoTotalCentavos: number | null;
  fechaDeInicio: string;
  juzgado: string | null;
  expediente: string | null;
  fechaDeNotificacion: string | null;
  beneficiarioTerceroId: string | null;
  autorizacionEscrita: boolean;
  alcanzaAguinaldoYBono14: boolean;
  incluyeBonificacion: boolean;
  alimentosAtrasadosDesde: string | null;
  /** Cómo se mide la orden en el finiquito; obligatoria en los embargos y nula en las demás clases (PL-8f). */
  enLaLiquidacion: MedidaEnLaLiquidacion | null;
  /** Lo que la orden manda retener de la liquidación; solo con `monto_ordenado`. */
  montoEnLaLiquidacionCentavos: number | null;
  /** La orden de alimentos alcanza la indemnización (CT art. 82 en relación con el 97). */
  alcanzaIndemnizacion: boolean;
}

/** Las clases que se condonan al terminarlas con saldo: lo que el patrono adelantó o prestó (§31.3). */
export const esCondonable = (clase: ClaseDeDescuento): boolean =>
  clase === 'anticipo' || clase === 'deuda_con_el_patrono';
