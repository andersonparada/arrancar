import type { ConstanciaDeEntrega } from '../../dominio/pagos/datos-de-pago.js';
import {
  esEmbargo,
  type ClaseDeDescuento,
  type DineroDeLaCaja,
  type EstadoDeDescuento,
  type FormaDeDescuento,
  type FormaDePagoDeAnticipo,
  type FormaDePagoDirecto,
  type MedidaEnLaLiquidacion,
  type SubtipoDeDeuda,
  type TipoDeConstancia,
} from '../../dominio/datos-de-descuento.js';
import type { AccionPosible } from './acciones-de-descuento.js';
import type { SolicitudPendiente } from './solicitud-pendiente.dto.js';
import type { OrdenDeEmbargoDto } from './orden-de-embargo.dto.js';
import type { SolicitudDeOficio } from '../../dominio/embargos/datos-de-orden.js';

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
  /** Solo en la ficha de un anticipo en efectivo: salió del dinero guardado. */
  salioDelDineroGuardado?: boolean;
  id: string;
  trabajadorId: string;
  /** Solo el nombre, para quien ve el descuento sin ver trabajadores. Solo en la lista y la ficha. */
  trabajadorNombre?: string | null;
  localidadId: string;
  grupoDePagoId: string;
  conceptoId: string;
  clase: ClaseDeDescuento;
  forma: FormaDeDescuento;
  cuota: string | null;
  porcentaje: string | null;
  montoTotal: string | null;
  /** Lo descontado en planillas aprobadas; en una orden que continúa a otra, suma lo de la cadena. */
  descontado: string | null;
  /** ¿Alguna planilla aprobada aplicó esta orden misma? Es lo que impide corregirla y anularla. */
  aplicado?: boolean;
  /** Lo que falta: el monto total menos lo descontado; `null` sin monto total. */
  saldo: string | null;
  fechaDeInicio: string;
  juzgado: string | null;
  expediente: string | null;
  fechaDeNotificacion: string | null;
  beneficiarioTerceroId: string | null;
  /** El beneficiario por su nombre; el de un embargo solo llega a quien lo ve, porque el embargo entero se oculta. */
  beneficiario?: { id: string; nombre: string } | null;
  /** Los datos del oficio; solo en los embargos. */
  orden?: OrdenDeEmbargoDto | null;
  /** Lo pedido sobre un embargo que espera a otra persona. Solo en la lista y la ficha. */
  solicitudesPendientes?: SolicitudPendiente[];
  /** Lo que hoy se puede hacer, con el motivo de cada bloqueo. Solo en la lista y la ficha. */
  acciones?: AccionPosible[];
  /** Un anticipo asignado a un retiro que el custodio aún no entrega. */
  entregaPendiente?: boolean;
  autorizacionEscrita: boolean;
  alcanzaAguinaldoYBono14: boolean;
  incluyeBonificacion: boolean;
  alimentosAtrasadosDesde: string | null;
  enLaLiquidacion: MedidaEnLaLiquidacion | null;
  montoEnLaLiquidacion: string | null;
  alcanzaIndemnizacion: boolean;
  /** Solo en la deuda con el patrono (§37.3). */
  subtipoDeDeuda: SubtipoDeDeuda | null;
  constanciaTipo: TipoDeConstancia | null;
  constanciaNumero: string | null;
  constanciaFecha: string | null;
  constanciaArchivoId: string | null;
  /** Lo que el trabajador abonó, en vigente (§37.4); `null` sin monto total o sin ver montos. */
  abonado: string | null;
  /** Lo reintegrado por haberle descontado de más; `null` sin ver montos. */
  reintegrado: string | null;
  /** Reintegros registrados que aún no se pagan: deuda del patrono; `null` sin ver montos. */
  reintegradoPorPagar?: string | null;
  /** Solo en la ficha: lo más que hoy se puede reintegrar; `null` sin ver montos. */
  maximoAReintegrar?: string | null;
  /** Los períodos mínimos del plan del anticipo cuando se creó (§37.5 d); `null` en las demás clases. */
  periodosMinimosDelPlan: number | null;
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
  /** Quien marcó la entrega vigente del efectivo (separación de funciones); `null` si no hay. */
  entregadoPor?: string | null;
  /** Anulado porque se registró mal; no es condonación (§37.20). */
  anuladoPorError?: boolean;
  /** Solo en un anticipo cargado por Excel: cuándo se entregó de verdad y el vale. */
  fechaDeEntregaAnterior?: string | null;
  valeDeEntregaAnterior?: string | null;
  dineroDeLaCaja?: DineroDeLaCaja | null;
  /** Solo en un anticipo que se puede corregir: el día en que se registró su entrega, tope de la corrección. */
  diaDeRegistroDeLaEntrega?: string | null;
  corregidoEnDescuentoId?: string | null;
  /** Tiene una condonación vigente. */
  condonado?: boolean;
  /** Su reintegro se puede devolver con el finiquito (§37.31, 4). */
  seDevuelveConElFiniquito?: boolean;
}

/** Lo que se escribe de un descuento; el dinero va como texto y el concepto, si falta, es el de sistema de la clase. */
export interface SolicitudDeDescuento extends SolicitudDeOficio {
  /** La orden terminada a la que esta continúa (reducción, aclaración o reemplazo del mismo embargo). */
  continuaAId?: string | null | undefined;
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
  subtipoDeDeuda?: SubtipoDeDeuda | null;
  constanciaTipo?: TipoDeConstancia | null;
  constanciaNumero?: string | null;
  constanciaFecha?: string | null;
  /** Solo por Excel, para un anticipo ya entregado (carga de saldos). */
  fechaDeEntregaAnterior?: string | null;
  valeDeEntregaAnterior?: string | null;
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
  forma: FormaDePagoDirecto;
  cuentaBancariaId?: string | null;
  chequeraId?: string | null;
  chequeId?: string | null;
  referencia?: string | null;
  /** Quien entrega el efectivo, cuando no hay banco. */
  pagador?: string | null;
  /** Con efectivo sin banco: firma o huella de quien recibe; obligatoria. */
  constancia?: ConstanciaDeEntrega | null | undefined;
  /** Con efectivo sin banco: sale «del dinero guardado de las ventas», con Bancos activo o sin él. */
  delDineroGuardado?: boolean | undefined;
}

/** Lo que se pide para registrar un anticipo y pagarlo; el monto de Bancos sale del servidor, no de la forma de pago. */
export interface SolicitudDeAnticipo extends Omit<DatosDePagoDeAnticipo, 'forma'> {
  /** Sin forma, el anticipo queda «por pagar» y lo entrega otra persona con `PagarAnticipo`. */
  forma?: FormaDePagoDirecto | undefined;
  trabajadorId: string;
  /** El anticipo entregado, en quetzales. */
  monto: string;
  /** Cómo se descuenta: la cuota de cada planilla (por omisión, todo en la primera) o un porcentaje. */
  cuota?: string | null;
  porcentaje?: string | null;
  /** Vale del período: se cobra en la planilla de su período, sin cuota (`planilla.anticipos.vales_del_periodo`). */
  valeDelPeriodo?: boolean;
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
    ...(descuento.orden && { orden: { ...descuento.orden, montoDeAtrasos: null } }),
    descontado: null,
    ...(descuento.solicitudesPendientes && {
      solicitudesPendientes: descuento.solicitudesPendientes.map((solicitud) => ({ ...solicitud, monto: null })),
    }),
    abonado: null,
    reintegrado: null,
    reintegradoPorPagar: null,
    ...(descuento.maximoAReintegrar !== undefined && { maximoAReintegrar: null }),
    saldo: null,
  };
}

/** Los embargos solo los ve quien tiene `planilla.embargos.ver`. */
export const esVisible = (descuento: Pick<DescuentoDto, 'clase'>, vista: VistaDeDescuentos): boolean =>
  vista.verEmbargos || !esEmbargo(descuento.clase);

/** Lo que se pide para ver el plan de descuento de un anticipo antes de registrarlo. */
export type SolicitudDePlanDeAnticipo = Pick<
  SolicitudDeAnticipo,
  'monto' | 'cuota' | 'porcentaje' | 'autorizacionEscrita' | 'valeDelPeriodo'
>;

/**
 * El plan con que se descontaría un anticipo (CT art. 99): lo calcula el servidor con las mismas reglas de
 * `RegistrarAnticipo`, para mostrarlo al trabajador antes de confirmar. Sin guardar nada.
 */
export interface PlanDeAnticipoDto {
  monto: string;
  forma: 'cuota' | 'porcentaje' | 'vale_del_periodo';
  /** La cuota de cada planilla; `null` si se descuenta un porcentaje de la base. */
  cuota: string | null;
  porcentaje: string | null;
  /** En cuántas planillas se descuenta; `null` con porcentaje (depende de la base de cada planilla). */
  planillas: number | null;
  /** `planilla.anticipos.periodos_minimos` de hoy: el que se guardaría con el anticipo. */
  periodosMinimos: number;
}
