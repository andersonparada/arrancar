/** Lo retenido para terceros y sus pagos, como lo manda el servidor. El dinero va como texto; sin ver montos, nulo. */
import type { ClaseDeDescuento } from './descuentos.tipos';
import type { AvisoDePago } from './pagos.tipos';

export type FormaDePagoDeRetencion = 'transferencia' | 'sin_banco';
export type MedioRealDeRetencion = 'efectivo' | 'cheque' | 'transferencia';
export type EntregaDeRetencion = 'al_beneficiario' | 'a_una_cuenta' | 'al_juzgado';

export interface SenalDeAutorizacion {
  por: 'liberacion' | 'cambio_de_entrega';
  nombre: string | null;
  usuarioDesde: string | null;
  autorizadaEl: string;
  ultimoCambioDeContrasena: string | null;
  contrasenaPuestaPorOtro: boolean;
}

export interface SenalesDelPago {
  registroLaOrden: string | null;
  pagadoPor: string | null;
  autorizaciones: SenalDeAutorizacion[];
}

export interface PagoDeRetencion {
  id: string;
  numero: number;
  anio: number;
  deEmbargo: boolean;
  estado: 'vigente' | 'anulado';
  fecha: string;
  forma: FormaDePagoDeRetencion;
  movimientoId: string | null;
  medioReal: MedioRealDeRetencion | null;
  pagador: string | null;
  referenciaDelMedio: string | null;
  monto: string | null;
  /** Tiene líneas que quien mira no ve: no se anula ni se le anota comprobante. */
  incompleto: boolean;
  beneficiario: { id: string; nombre: string | null };
  entrega: EntregaDeRetencion;
  receptor: string;
  cuentaDeEntrega: string | null;
  separacion: 'cumplida' | 'excepcion';
  motivoDeSeparacion: string | null;
  comprobanteNumero: string | null;
  comprobanteFecha: string | null;
  fechaDeAnulacion: string | null;
  motivoDeAnulacion: string | null;
  lineas: { lineaId: string; monto: string | null; liberada: boolean }[];
  avisos: AvisoDePago[];
  senales: SenalesDelPago | null;
}

export type Situacion = 'por_aclarar' | 'tras_el_cese' | 'orden_por_error';
export type Impedimento =
  'orden_por_completar' | 'entrega_sin_decir' | 'orden_por_error' | 'tras_el_cese' | 'destino_no_deja_pagar';
export type FrenoDeLaLinea = 'no_pagar' | 'oficio_de_alimentos' | 'alimentos_lo_alcanzan';
export type MotivoDeInformePendiente = 'no_alcanza' | 'disputa' | 'pide_aclaracion';

export interface ParteDeRetencion {
  monto: string | null;
  puedePagar: boolean;
  porQueNo: string[];
  conExcepcion: boolean;
}

export interface Retencion {
  lineaId: string;
  planillaId: string;
  periodoDesde: string;
  periodoHasta: string;
  antiguedadEnDias: number;
  diasDesdeLaAprobacion: number;
  trabajador: { id: string; nombre: string | null };
  descuentoId: string;
  clase: ClaseDeDescuento;
  referencia: string | null;
  beneficiario: { id: string | null; nombre: string | null };
  retenido: string | null;
  pagado: string | null;
  /** Lo que pasó a otra orden y las referencias de las que lo recibieron. */
  reasignado: string | null;
  reasignadoA: string[];
  /** Alguna resolución favorece a otra orden. */
  puedePasarse: boolean;
  devuelto: string | null;
  enDisputa: string | null;
  /** Lo que hoy no puede salir; `enDisputa` incluye además lo liberado. */
  frenado: string | null;
  porPagar: string | null;
  sinDisputa: ParteDeRetencion;
  liberada: ParteDeRetencion;
  liberacionFrenada: (AvisoDePago & { seLiberaHoy: string | null }) | null;
  situacion: Situacion | null;
  urgente: boolean;
  vencido: boolean;
  alimentosEnCero: boolean;
  porInformar: MotivoDeInformePendiente[];
  impedimento: Impedimento | null;
  avisos: AvisoDePago[];
  frenos: FrenoDeLaLinea[];
}

export interface FaltaInformar {
  lineaId: string;
  planillaId: string;
  descuentoId: string;
  referencia: string | null;
  trabajador: { id: string; nombre: string | null };
  periodoDesde: string;
  periodoHasta: string;
  motivos: MotivoDeInformePendiente[];
  diasDesdeLaAprobacion: number;
  vencido: boolean;
  urgente: boolean;
}

export interface PagoSinComprobante {
  pagoId: string;
  anio: number;
  numero: number;
  fecha: string;
  antiguedadEnDias: number;
  monto: string | null;
  deEmbargo: boolean;
  incompleto: boolean;
}

/** Lo que pasó de otra orden a esta y falta pagarle. */
export interface ReasignacionPorPagar {
  autorizacionId: string;
  lineaId: string;
  periodoDesde: string;
  periodoHasta: string;
  descuentoId: string;
  clase: ClaseDeDescuento;
  trabajador: { id: string; nombre: string | null };
  beneficiario: { id: string; nombre: string | null };
  referencia: string | null;
  referenciaDeOrigen: string | null;
  porPagar: string | null;
  puedePagar: boolean;
  propia: boolean;
  yaNoSirve: boolean;
}

export interface RetencionesPorEntregar {
  lineas: Retencion[];
  reasignaciones: ReasignacionPorPagar[];
  faltaInformar: FaltaInformar[];
  sinComprobante: PagoSinComprobante[];
  plazoEnDias: number;
  totalPorPagar: string | null;
  incompleto: boolean;
  sinExcepcion: boolean;
}

export interface DestinoDeRetencion {
  entrega: EntregaDeRetencion;
  receptor: string;
  cuentaDeEntrega: string | null;
}

export interface DatosDePagoDeRetencion {
  lineaIds: string[];
  lineaIdsLiberadas: string[];
  /** Lo que pasó de otras órdenes; se paga aparte. */
  reasignaciones?: string[];
  forma: FormaDePagoDeRetencion;
  cuentaBancariaId?: string | null;
  medioReal?: MedioRealDeRetencion | null;
  pagador?: string | null;
  referenciaDelMedio?: string | null;
  fecha?: string | null;
  motivoDeSeparacion?: string | null;
  comprobante?: { numero: string; fecha: string } | null;
  claveDeIdempotencia?: string;
}
