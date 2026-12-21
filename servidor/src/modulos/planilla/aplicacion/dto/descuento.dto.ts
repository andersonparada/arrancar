import {
  esEmbargo,
  type ClaseDeDescuento,
  type EstadoDeDescuento,
  type FormaDeDescuento,
  type FormaDePagoDeAnticipo,
  type MedidaEnLaLiquidacion,
} from '../../dominio/datos-de-descuento.js';

/**
 * Quién mira: si ve los montos, si ve los embargos y si paga anticipos (`planilla.montos.ver`, `planilla.embargos.ver`
 * y `planilla.anticipos.pagar`, P-14).
 */
export interface VistaDeDescuentos {
  verMontos: boolean;
  verEmbargos: boolean;
  pagarAnticipos: boolean;
  /** `planilla.anticipos.condonar`: terminar un anticipo o una deuda con saldo. */
  condonarAnticipos: boolean;
}

/**
 * Un descuento programado como lo ve la pantalla. El dinero va como texto con dos decimales: sin `planilla.montos.ver`
 * salen en `null`; sin `planilla.embargos.ver` los embargos no se muestran.
 */
export interface DescuentoDto {
  id: string;
  trabajadorId: string;
  localidadId: string;
  grupoDePagoId: string;
  conceptoId: string;
  clase: ClaseDeDescuento;
  forma: FormaDeDescuento;
  cuota: string | null;
  porcentaje: string | null;
  montoTotal: string | null;
  /** Lo descontado en planillas aprobadas. */
  descontado: string | null;
  /** Lo que falta: el monto total menos lo descontado; `null` sin monto total. */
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
  enLaLiquidacion: MedidaEnLaLiquidacion | null;
  montoEnLaLiquidacion: string | null;
  alcanzaIndemnizacion: boolean;
  estado: EstadoDeDescuento;
  /** Por qué terminó una planilla aprobada: cubrió su monto total o, en un embargo, acabó la relación laboral (PL-8f). */
  terminadoPor: 'cubierto' | 'fin_de_la_relacion' | null;
  motivo: string | null;
  formaDePago: FormaDePagoDeAnticipo | null;
  movimientoId: string | null;
  pagador: string | null;
  fechaDePago: string | null;
  /** El usuario que lo registró y, si es un anticipo pagado, el que lo pagó (separación de funciones). */
  registradoPor: string | null;
  pagadoPor: string | null;
}

/** Lo que se escribe de un descuento; el dinero va como texto y el concepto, si falta, es el de sistema de la clase. */
export interface SolicitudDeDescuento {
  trabajadorId: string;
  conceptoId?: string | null;
  clase: ClaseDeDescuento;
  forma: FormaDeDescuento;
  cuota?: string | null;
  porcentaje?: string | null;
  montoTotal?: string | null;
  fechaDeInicio: string;
  juzgado?: string | null;
  expediente?: string | null;
  fechaDeNotificacion?: string | null;
  beneficiarioTerceroId?: string | null;
  autorizacionEscrita?: boolean;
  alcanzaAguinaldoYBono14?: boolean;
  incluyeBonificacion?: boolean;
  alimentosAtrasadosDesde?: string | null;
  enLaLiquidacion?: MedidaEnLaLiquidacion | null;
  montoEnLaLiquidacion?: string | null;
  alcanzaIndemnizacion?: boolean;
}

export interface FiltroDeDescuentos {
  trabajadorId?: string;
  clase?: ClaseDeDescuento;
  estado?: EstadoDeDescuento;
}

/** Cómo sale el dinero de un anticipo: por Bancos (transferencia o cheque no negociable) o en efectivo sin banco. */
export interface DatosDePagoDeAnticipo {
  /** `AAAA-MM-DD`: hoy si falta; nunca futura. */
  fecha?: string | null;
  forma: FormaDePagoDeAnticipo;
  cuentaBancariaId?: string | null;
  chequeraId?: string | null;
  chequeId?: string | null;
  referencia?: string | null;
  /** Quien entrega el efectivo, cuando no hay banco. */
  pagador?: string | null;
}

/** Lo que se pide para registrar un anticipo y pagarlo; el monto de Bancos sale del servidor, no de la forma de pago. */
export interface SolicitudDeAnticipo extends Omit<DatosDePagoDeAnticipo, 'forma'> {
  /** Sin forma, el anticipo queda «por pagar» y lo entrega otra persona con `PagarAnticipo`. */
  forma?: FormaDePagoDeAnticipo | undefined;
  trabajadorId: string;
  /** El anticipo entregado, en quetzales. */
  monto: string;
  /** Cómo se descuenta: la cuota de cada planilla (por omisión, todo en la primera) o un porcentaje. */
  cuota?: string | null;
  porcentaje?: string | null;
  /** Consta por escrito que el trabajador pidió descontarlo en menos de cinco períodos (CT art. 99). */
  autorizacionEscrita?: boolean;
  conceptoId?: string | null;
  claveDeIdempotencia?: string;
  /** Por qué se registra y paga a la vez (opcional): queda en el rastro de `planilla.anticipos.separacion_de_funciones`. */
  motivo?: string | null;
}

/** El único lugar donde se decide qué ve cada quien de un descuento (S6, P-14). */
export function proyectarDescuento(descuento: DescuentoDto, vista: VistaDeDescuentos): DescuentoDto {
  if (vista.verMontos) return descuento;
  return {
    ...descuento,
    cuota: null,
    porcentaje: null,
    montoTotal: null,
    montoEnLaLiquidacion: null,
    descontado: null,
    saldo: null,
  };
}

/** Los embargos solo los ve quien tiene `planilla.embargos.ver`. */
export const esVisible = (descuento: Pick<DescuentoDto, 'clase'>, vista: VistaDeDescuentos): boolean =>
  vista.verEmbargos || !esEmbargo(descuento.clase);
