import type { EstadoDeLaPersona } from './descuentos-del-servidor.tipos';
import type { AccionPosible, DatosParaCorregir } from './descuentos-del-servidor.tipos';
import type { DatosDelOficio, OrdenDeEmbargo, SolicitudPendiente } from './embargos.tipos';
import type { AvisoDePago, ConstanciaDeEntrega } from './pagos.tipos';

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
export const ESTADOS_DE_DESCUENTO = ['vigente', 'por_pagar', 'terminado', 'anulado'] as const;
export const SUBTIPOS_DE_DEUDA = ['prestamo', 'tienda_o_comisariato', 'danos'] as const;
export const TIPOS_DE_CONSTANCIA = [
  'documento_firmado',
  'documento_de_venta',
  'aceptacion_escrita',
  'sentencia',
  'solicitud_del_sindicato',
  'autorizacion_del_trabajador',
] as const;
export const FORMAS_DE_PAGO_DE_ANTICIPO = ['transferencia', 'cheque', 'efectivo_sin_banco'] as const;

/** Cómo la orden manda retener un embargo del finiquito (PL-8f); se lee de la orden, no se propone. */
export const MEDIDAS_EN_LA_LIQUIDACION = [
  'no_alcanza',
  'porcentaje_de_la_orden',
  'hasta_el_limite',
  'monto_ordenado',
  'lo_que_falta_del_mes',
] as const;

export type ClaseDeDescuento = (typeof CLASES_DE_DESCUENTO)[number];
export type FormaDeDescuento = (typeof FORMAS_DE_DESCUENTO)[number];
export type SubtipoDeDeuda = (typeof SUBTIPOS_DE_DEUDA)[number];
export type TipoDeConstancia = (typeof TIPOS_DE_CONSTANCIA)[number];
export type EstadoDeDescuento = (typeof ESTADOS_DE_DESCUENTO)[number];
export type FormaDePagoDeAnticipo = (typeof FORMAS_DE_PAGO_DE_ANTICIPO)[number];
export type MedidaEnLaLiquidacion = (typeof MEDIDAS_EN_LA_LIQUIDACION)[number];

/** Un descuento programado como lo manda el servidor; sin ver montos, el dinero llega en `null`. */
export interface Descuento extends DatosParaCorregir, EstadoDeLaPersona {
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
  /** El beneficiario por su nombre, como lo manda el servidor. */
  beneficiario?: { id: string; nombre: string } | null;
  orden?: OrdenDeEmbargo | null;
  /** Lo pedido sobre un embargo que espera a otra persona (solo en la lista y la ficha). */
  solicitudesPendientes?: SolicitudPendiente[];
  /** Lo que hoy se puede hacer según el servidor, con el motivo de cada bloqueo. */
  acciones?: AccionPosible[];
  autorizacionEscrita: boolean;
  alcanzaAguinaldoYBono14: boolean;
  incluyeBonificacion: boolean;
  alimentosAtrasadosDesde: string | null;
  /** Solo los embargos: cómo se retiene en el finiquito. */
  enLaLiquidacion: MedidaEnLaLiquidacion | null;
  montoEnLaLiquidacion: string | null;
  alcanzaIndemnizacion: boolean;
  /** Solo en la deuda con el patrono: de qué es la deuda. */
  subtipoDeDeuda: SubtipoDeDeuda | null;
  constanciaTipo: TipoDeConstancia | null;
  constanciaNumero: string | null;
  constanciaFecha: string | null;
  /** Lo que la persona devolvió en abonos vigentes; `null` sin ver montos. */
  abonado: string | null;
  /** Lo devuelto a la persona por habérsele descontado de más; `null` sin ver montos. */
  reintegrado: string | null;
  /** Reintegros registrados que aún no se pagan (deuda del patrono); `null` sin ver montos. */
  reintegradoPorPagar?: string | null;
  /** Solo al pedir un descuento: lo más que hoy se puede reintegrar; `null` sin ver montos. */
  maximoAReintegrar?: string | null;
  /** Los períodos mínimos con que se creó el anticipo; `null` en las demás clases. */
  periodosMinimosDelPlan: number | null;
  estado: EstadoDeDescuento;
  /** Por qué terminó una planilla aprobada: cubrió su monto total o acabó la relación laboral (embargos). */
  terminadoPor: 'cubierto' | 'fin_de_la_relacion' | null;
  /** Una planilla aprobada ya la usó, aunque no haya retenido nada. */
  aplicado?: boolean;
  motivo: string | null;
  formaDePago: FormaDePagoDeAnticipo | 'efectivo_de_retiro' | null;
  /** Solo al pedir un anticipo en efectivo: salió del dinero guardado. */
  salioDelDineroGuardado?: boolean;
  /** El movimiento de Bancos con que salió un anticipo. */
  movimientoId?: string | null;
  /** Anulado porque se registró mal; no es condonación. */
  anuladoPorError?: boolean;
  fechaDePago: string | null;
  pagador: string | null;
  registradoPor: string | null;
  pagadoPor: string | null;
}

/** Lo que se escribe de un descuento; el dinero va como texto. */
export interface DatosDeDescuento extends Partial<DatosDelOficio> {
  trabajadorId: string;
  /** Sin él, el servidor pone el concepto de sistema de la clase. */
  conceptoId?: string;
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
  subtipoDeDeuda: SubtipoDeDeuda | null;
  constanciaTipo: TipoDeConstancia | null;
  constanciaNumero: string | null;
  constanciaFecha: string | null;
}

/** Cómo sale el dinero de un anticipo; Bancos pone el resto. */
export interface DatosDePagoDeAnticipo {
  fecha: string | null;
  forma: FormaDePagoDeAnticipo;
  cuentaBancariaId: string | null;
  chequeraId: string | null;
  referencia: string | null;
  pagador: string | null;
  /** Solo en efectivo sin banco: la persona firmó o puso su huella al recibir. */
  constancia?: ConstanciaDeEntrega;
  /** El efectivo sale del dinero guardado de las ventas. */
  delDineroGuardado?: boolean;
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
  /** Vale del período: se descuenta completo en la planilla de su fecha. */
  valeDelPeriodo?: boolean;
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

/** Lo que cuesta descontar un anticipo, calculado por el servidor con las reglas de la empresa. */
export interface PlanDeAnticipo {
  monto: string;
  forma: 'cuota' | 'porcentaje' | 'vale_del_periodo';
  /** La cuota de cada planilla; `null` si se descuenta un porcentaje o es un vale. */
  cuota: string | null;
  porcentaje: string | null;
  /** En cuántas planillas se descuenta; `null` con porcentaje. */
  planillas: number | null;
  /** Los períodos mínimos que la empresa tiene configurados hoy. */
  periodosMinimos: number;
}

export interface DatosDePlanDeAnticipo {
  valeDelPeriodo?: boolean;
  monto: string;
  cuota: string | null;
  porcentaje: string | null;
  autorizacionEscrita: boolean;
}

export type EstadoDeAbono = 'vigente' | 'por_pagar' | 'anulado';

/** Un abono en efectivo: lo que la persona devolvió de un anticipo o una deuda. */
export interface Abono {
  id: string;
  descuentoId: string;
  tipo: 'abono' | 'reintegro';
  forma: 'efectivo' | 'deposito' | 'en_planilla' | 'transferencia' | 'cheque' | 'por_banco';
  fecha: string;
  monto: string;
  motivo: string;
  recibidoPor: string | null;
  movimientoId: string | null;
  terminoElDescuento: boolean;
  estado: EstadoDeAbono;
  fechaDeAnulacion: string | null;
  motivoDeAnulacion: string | null;
  registradoPor: string | null;
  /** Un reintegro que va con la planilla y todavía no se ha pagado. */
  pendienteDePago?: boolean;
}

/** Lo que responde registrar o anular un abono. */
export type AbonoConAdvertencias = Abono & { advertencias?: AvisoDePago[]; numeroDeCheque?: number };

/** En efectivo (quien lo recibió) o, con Bancos activo, por depósito (la cuenta donde entró). */
export interface DatosDeAbono {
  monto: string;
  fecha: string | null;
  recibidoPor?: string;
  cuentaBancariaId?: string;
  referencia?: string | null;
  motivo: string;
}

/** Devolver lo descontado de más; el medio solo va cuando la empresa los paga por Bancos. */
export interface DatosDeReintegro {
  monto: string;
  fecha: string | null;
  motivo: string;
  forma?: 'transferencia' | 'cheque' | 'por_banco' | 'efectivo';
  /** En efectivo, quien firma de recibido. */
  recibidoPor?: string;
  /** Bancos pide aprobación: se devuelve con la próxima planilla. */
  conLaPlanilla?: boolean;
  cuentaBancariaId?: string;
  chequeraId?: string;
  referencia?: string;
}

export type * from './descuentos-cierre.tipos';

export type * from './descuentos-del-servidor.tipos';
