/** Lo de los embargos como lo manda el servidor: la orden del oficio, las resoluciones y las autorizaciones. */
import type { ClaseDeDescuento, Descuento } from './descuentos.tipos';
import type { ClaseRevisada } from './embargos-de-clase.tipos';
import type { CausaDeDevolucion, DevolucionRevisada } from './embargos-de-mas.tipos';

export type OrigenDeLaHora = 'cedula' | 'sello' | 'correo' | 'declaracion';
export type EntregaOrdenada = 'al_beneficiario' | 'a_una_cuenta' | 'al_juzgado' | 'no_lo_dice';
export type RespuestaSobreElExpediente = 'solo_el_aumento' | 'otra_parte' | 'nuevo_total';
export type InicioSegunElOficio = 'fecha' | 'no_lo_dice' | 'no_esta_claro';
export type AtrasosDelOficio = 'si' | 'no_los_ordena' | 'no_esta_claro';
export type AlcanceDeLoRetenido = 'si' | 'no' | 'no_lo_dice';

/** Los datos del oficio de un embargo, como se escriben. */
export interface DatosDelOficio {
  oficioNumero: string | null;
  oficioSinNumero: boolean;
  oficioFecha: string | null;
  recibidaPor: string | null;
  recibidaALas: string | null;
  origenDeLaHora: OrigenDeLaHora | null;
  entregaOrdenada: EntregaOrdenada | null;
  receptorOrdenado: string | null;
  cuentaDeEntrega: string | null;
  queTraeElOficio: RespuestaSobreElExpediente | null;
  continuaAId?: string | null;
  inicioSegunElOficio: InicioSegunElOficio | null;
  rigeDesde: string | null;
  traeAtrasos: AtrasosDelOficio | null;
  montoDeAtrasos: string | null;
  alcanzaLoRetenido: AlcanceDeLoRetenido | null;
}

export interface EntregaPorEnviar {
  entregaOrdenada: EntregaOrdenada | null;
  receptorOrdenado: string | null;
  cuentaDeEntrega: string | null;
  resolucionId: string | null;
  motivo: string;
}

/** La orden guardada: lo del oficio, su referencia y si falta completarla. */
/** Una orden reducida o aclarada que otra puede continuar; `puedeContinuarse` es falso si sigue vigente. */
export interface OrdenContinuable {
  descuentoId: string;
  expediente: string | null;
  fechaDeNotificacion: string | null;
  resolucionRecibidaEl: string | null;
  puedeContinuarse: boolean;
}

export interface OrdenDeEmbargo extends DatosDelOficio {
  /** La primera de su cadena, si continúa a otra. */
  ordenOriginalId?: string | null;
  referencia: string;
  porCompletar: boolean;
}

export type TipoDeResolucion =
  'reparto' | 'levantamiento' | 'entrega' | 'reduccion_o_aclaracion' | 'sobre_lo_retenido' | 'no_pagar';
export type DestinoDeLoRetenido =
  'devolver_al_trabajador' | 'entregar_al_acreedor' | 'entregar_al_juzgado' | 'no_lo_dice';
export type Firmeza = 'consta' | 'no_consta' | 'ordena_cumplir_ya';

export interface DatosDeResolucion {
  tipo: TipoDeResolucion;
  numero: string | null;
  fecha: string;
  recibidaEl: string;
  recibidaPor: string;
  dejaDeRetenerDesde: string | null;
  destinoDeLoRetenido: DestinoDeLoRetenido | null;
  firmeza: Firmeza | null;
  montoAlcanzado: string | null;
  notas: string | null;
  /** Si favorece a la orden de su ficha; `null` si no nombra otras. */
  favoreceAEsta: boolean | null;
  otrasOrdenes: { descuentoId: string; favorecida: boolean }[];
}

export interface Resolucion extends DatosDeResolucion {
  id: string;
  descuentoId: string;
  /** Registrada por error: se sigue viendo, con su motivo, y no sirve para nada. */
  anulada: boolean;
  motivoDeAnulacion: string | null;
}

/** Una resolución con lo que hoy permite hacer con la orden: lo decide el servidor. */
export interface ResolucionDeLaOrden extends Resolucion {
  sirveParaTerminar: boolean;
  rigeDesdeLaFecha: string | null;
  sirveParaDevolver: boolean;
}

export interface ResumenDeResoluciones {
  resoluciones: ResolucionDeLaOrden[];
  porSolicitar: string;
  porReintegrar: string;
  autorizadoPorUsted: boolean;
  /** Cómo terminar hoy la orden que un levantamiento registrado en su ficha deja sin efecto; `null` si no lo hay. */
  terminacion: FormaDeTerminar | null;
  pendientes: SolicitudPendiente[];
  /** Parte de lo retenido la alcanza otra orden, o una de no pagar: no se puede devolver. */
  retenidoPorOtraOrden: boolean;
  /** La persona tiene hoy una relación vigente; sin ella lo suyo se le paga aparte. */
  trabajaAqui?: boolean;
}

export type FormaDeTerminar = 'directa' | 'por_autorizar';

/** Lo que responde registrar una resolución. */
export interface ResolucionConTerminacion extends Resolucion {
  terminacion: FormaDeTerminar | null;
}

export type TipoDeAutorizacion =
  | 'liberar'
  | 'reasignar'
  | 'devolver'
  | 'cambiar_entrega'
  | 'corregir_recepcion'
  | 'corregir_alimentos_atrasados'
  | 'corregir_alcance'
  | 'corregir_lo_que_pide'
  | 'corregir_clase'
  | 'devolver_de_mas'
  | 'alta_anterior'
  | 'terminar'
  | 'anular'
  | 'quitar_autorizacion'
  | 'terminar_por_error';
export type EstadoDeAutorizacion = 'solicitada' | 'autorizada' | 'rechazada' | 'retirada' | 'sin_efecto';

/** Algo pedido sobre una orden que todavía espera a otra persona. */
export interface SolicitudPendiente {
  id: string;
  tipo: TipoDeAutorizacion;
  /** El monto de una devolución; `null` en lo demás o sin ver montos. */
  monto: string | null;
  solicitadaEn: string;
}

export interface Autorizacion {
  id: string;
  descuentoId: string;
  tipo: TipoDeAutorizacion;
  resolucionId: string | null;
  /** La orden a la que pasa lo retenido, en un traslado. */
  ordenDestinoId?: string | null;
  monto: string | null;
  /** Por qué se devuelve sin resolución (solo en «devolver de más»). */
  causa?: CausaDeDevolucion | null;
  /** El papel que respalda lo que se devuelve o se corrige. */
  documentoDeRespaldo?: string | null;
  cambio: { anterior: Record<string, unknown>; nuevo: Record<string, unknown> } | null;
  motivo: string;
  estado: EstadoDeAutorizacion;
  solicitadaEn: string;
  resueltaEn: string | null;
  motivoDeResolucion: string | null;
  trabajadorNombre: string;
  clase: ClaseDeDescuento;
  juzgado: string | null;
  expediente: string | null;
  solicitadaPorNombre: string;
  /** Quién registró la orden y lo retenido de ella que no se ha entregado. */
  ordenRegistradaPorNombre: string | null;
  retenidoSinEntregar: string;
  /** Si la retira quien la pidió, lo calculado mientras tanto sigue frenado. */
  retirarDejaFrenado: boolean;
  resueltaPorNombre: string | null;
  esMia: boolean;
  registreLaResolucion: boolean;
  sePuedeQuitar: boolean;
  /** Una devolución que ya no tiene de dónde salir: lo retenido bajó (planilla anulada u otra orden). */
  sinDineroQueDevolver?: boolean;
  /** Una liberación autorizada que dejó de servir: cambió a quién se entrega o la resolución. */
  yaNoSirve?: boolean;
  /** Autorizó con la contraseña que le pusieron al crearlo, o no consta de dónde salió. */
  senaDeContrasena?: 'inicial' | 'no_consta' | null;
}

/** Lo que ve quien va a autorizar una liberación o un traslado; la huella se devuelve al autorizar. */
export interface LoRevisado {
  entregaOrdenada: EntregaOrdenada | null;
  receptorOrdenado: string | null;
  cuentaDeEntrega: string | null;
  fijadoPorNombre: string | null;
  trasElCese: boolean;
  periodoDesde: string;
  periodoHasta: string;
  otrasOrdenes: { descuentoId: string; registradaPorNombre: string | null }[];
  huellaDeLoRevisado: string;
  /** Solo en un traslado: el beneficiario de la orden que recibe. */
  beneficiarioNombre?: string | null;
}

export interface DetalleDeAutorizacion {
  loRevisado?: LoRevisado | DevolucionRevisada | ClaseRevisada | null;
  autorizacion: Autorizacion;
  resolucion: Resolucion | null;
  orden: Descuento;
  otrasOrdenes: Descuento[];
}

/** Una orden a la que una resolución permite pasar lo retenido; sin `maximo`, el caso todavía no se puede. */
export interface TrasladoPosible {
  resolucionId: string;
  ordenDestinoId: string;
  expediente: string | null;
  maximo: string | null;
}
