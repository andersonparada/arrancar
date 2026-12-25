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
export const FORMAS_DE_DESCUENTO = ['cuota', 'porcentaje', 'monto_mensual', 'vale_del_periodo'] as const;
export const SUBTIPOS_DE_DEUDA = ['prestamo', 'tienda_o_comisariato', 'danos'] as const;
export const TIPOS_DE_CONSTANCIA = [
  'documento_firmado',
  'documento_de_venta',
  'aceptacion_escrita',
  'sentencia',
  'solicitud_del_sindicato',
  'autorizacion_del_trabajador',
] as const;
export const ESTADOS_DE_DESCUENTO = ['vigente', 'por_pagar', 'terminado', 'anulado'] as const;
/**
 * Por qué se cerró un descuento (§37.14). `abono` y `planilla` son los únicos cierres que se deshacen solos; `manual` es
 * un cierre a mano sin saldo que perdonar (un embargo que se levantó).
 */
export const CAUSAS_DEL_CIERRE = [
  'abono',
  'planilla',
  'condonacion',
  'anulacion',
  'manual',
  'error_de_registro',
] as const;
export const FORMAS_DE_PAGO_DE_ANTICIPO = [
  'transferencia',
  'cheque',
  'efectivo_sin_banco',
  'efectivo_de_retiro',
] as const;
/** Las formas con las que se paga en el acto; el efectivo de un retiro se asigna y lo entrega su custodio (§37.20). */
export const FORMAS_DE_PAGO_DIRECTO = ['transferencia', 'cheque', 'efectivo_sin_banco'] as const;
/** Respuesta a «¿Salió el dinero de la caja?» al anular un anticipo registrado por error (§37.20). */
export const DINEROS_DE_LA_CAJA = ['no_salio', 'a_otra_persona'] as const;
/** Cómo se mide una orden de embargo en el finiquito (PL-8f, §23.5): lo dice la orden, nunca se propone una. */
export const MEDIDAS_EN_LA_LIQUIDACION = [
  'no_alcanza',
  'porcentaje_de_la_orden',
  'hasta_el_limite',
  'monto_ordenado',
  'lo_que_falta_del_mes',
] as const;

export type ClaseDeDescuento = (typeof CLASES_DE_DESCUENTO)[number];
export type FormaDeDescuento = (typeof FORMAS_DE_DESCUENTO)[number];
export type EstadoDeDescuento = (typeof ESTADOS_DE_DESCUENTO)[number];
export type CausaDelCierre = (typeof CAUSAS_DEL_CIERRE)[number];
export type FormaDePagoDeAnticipo = (typeof FORMAS_DE_PAGO_DE_ANTICIPO)[number];
export type FormaDePagoDirecto = (typeof FORMAS_DE_PAGO_DIRECTO)[number];
export type DineroDeLaCaja = (typeof DINEROS_DE_LA_CAJA)[number];
export type MedidaEnLaLiquidacion = (typeof MEDIDAS_EN_LA_LIQUIDACION)[number];
export type SubtipoDeDeuda = (typeof SUBTIPOS_DE_DEUDA)[number];
export type TipoDeConstancia = (typeof TIPOS_DE_CONSTANCIA)[number];

/**
 * La constancia de un anticipo o una deuda con el patrono (CT arts. 61, 62 y 99): el documento firmado, el de venta, la
 * aceptación escrita del trabajador o la sentencia. Lleva el número o la fecha del documento y, opcional, su archivo.
 */
export interface ConstanciaDeDescuento {
  tipo: TipoDeConstancia;
  numero: string | null;
  fecha: string | null;
  archivoId: string | null;
}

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

/**
 * Los voluntarios exigen marcar la autorización escrita del trabajador (CT art. 61). La cuota sindical o de cooperativa no:
 * le basta la solicitud de la organización o la del trabajador, que es su constancia (§37.23, punto 7).
 */
export const exigeAutorizacionEscrita = (clase: ClaseDeDescuento): boolean =>
  clase === 'prestamo_de_tercero' || clase === 'otro_voluntario';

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
  /** Solo en `deuda_con_el_patrono`, donde es obligatorio (§37.3). */
  subtipoDeDeuda: SubtipoDeDeuda | null;
  /** Obligatoria en `deuda_con_el_patrono`; opcional en el anticipo (aumento de deuda); las demás clases no la llevan. */
  constancia: ConstanciaDeDescuento | null;
  /**
   * La foto de `planilla.anticipos.periodos_minimos` al crear el anticipo o la deuda por daños (§37.5 d y §37.19):
   * `null` en lo demás. La
   * validación de la cuota y la cuota del excedente de un vale usan esta misma N.
   */
  periodosMinimosDelPlan: number | null;
}

/** Las clases que se condonan al terminarlas con saldo: lo que el patrono adelantó o prestó (§31.3). */
export const esCondonable = (clase: ClaseDeDescuento): boolean =>
  clase === 'anticipo' || clase === 'deuda_con_el_patrono';

/** La causa de un cierre y, si fue un abono, el abono que lo terminó (para seguirle la pista). */
export interface CierreDelDescuento {
  causa: CausaDelCierre;
  abonoId: string | null;
  /** La resolución que manda dejar de retener; solo en un embargo terminado a mano. */
  resolucionId?: string | null;
}

/** Los cierres que se deshacen: el que causó un abono o una planilla aprobada. */
export const esCierreReversible = (causa: CausaDelCierre): boolean => causa === 'abono' || causa === 'planilla';
