import type { AvisoDePago } from '../../dominio/pagos/avisos-de-pago.js';
import type { ClaseDeDescuento } from '../../dominio/datos-de-descuento.js';
import type { Impedimento, Situacion } from '../../dominio/embargos/partes-de-la-retencion.js';
import type { MotivoDeInforme } from '../../dominio/embargos/seguimiento-de-la-retencion.js';

/** Una parte de lo retenido; el dinero va como texto y es nulo sin `planilla.montos.ver`. */
export interface ParteDto {
  monto: string | null;
  puedePagar: boolean;
  porQueNo: string[];
  conExcepcion: boolean;
}

export interface RetencionDto {
  lineaId: string;
  reciboId: string;
  planillaId: string;
  periodoDesde: string;
  periodoHasta: string;
  fechaDeDevengo: string;
  antiguedadEnDias: number;
  /** Con lo que se compara el plazo para resolver. */
  diasDesdeLaAprobacion: number;
  trabajador: { id: string; nombre: string | null };
  descuentoId: string;
  clase: ClaseDeDescuento;
  referencia: string | null;
  beneficiario: { id: string | null; nombre: string | null };
  localidadId: string;
  grupoDePagoId: string;
  retenido: string | null;
  pagado: string | null;
  /** Lo que pasó a otra orden y las referencias de las que lo recibieron. */
  reasignado: string | null;
  reasignadoA: string[];
  /** Alguna resolución favorece a otra orden: se puede pedir pasarle lo retenido. */
  puedePasarse: boolean;
  devuelto: string | null;
  enDisputa: string | null;
  /** Lo que hoy no puede salir: ni libre ni liberado. Es lo que se le dice «frenado» a la persona. */
  frenado: string | null;
  porPagar: string | null;
  sinDisputa: ParteDto;
  liberada: ParteDto;
  /** Una liberación que no se paga en parte, con lo que hoy suelta su resolución; el pago la rechaza igual. */
  liberacionFrenada: (AvisoDePago & { seLiberaHoy: string | null }) | null;
  situacion: Situacion | null;
  urgente: boolean;
  /** Algo sigue sin resolver y ya pasó el plazo de la empresa. */
  vencido: boolean;
  alimentosEnCero: boolean;
  porInformar: MotivoDeInforme[];
  impedimento: Impedimento | null;
  avisos: AvisoDePago[];
  /** Qué frena lo que está en disputa además de que falte la resolución. */
  frenos: ('no_pagar' | 'oficio_de_alimentos' | 'alimentos_lo_alcanzan')[];
}

/** Lo que todavía no consta que se informó al juzgado; sale de las líneas, aunque ya no haya nada por pagar. */
export interface FaltaInformarDto {
  lineaId: string;
  planillaId: string;
  descuentoId: string;
  referencia: string | null;
  trabajador: { id: string; nombre: string | null };
  periodoDesde: string;
  periodoHasta: string;
  motivos: MotivoDeInforme[];
  diasDesdeLaAprobacion: number;
  vencido: boolean;
  urgente: boolean;
}

export interface PagoSinComprobanteDto {
  pagoId: string;
  anio: number;
  numero: number;
  fecha: string;
  antiguedadEnDias: number;
  /** Nulo sin `planilla.montos.ver` o si el pago está incompleto. */
  monto: string | null;
  deEmbargo: boolean;
  /** Tiene líneas que no se ven. */
  incompleto: boolean;
}

/** Lo que pasó de otra orden a esta y falta pagarle. */
export interface ReasignacionPorPagarDto {
  autorizacionId: string;
  lineaId: string;
  periodoDesde: string;
  periodoHasta: string;
  descuentoId: string;
  descuentoDeOrigenId: string;
  clase: ClaseDeDescuento;
  trabajador: { id: string; nombre: string | null };
  beneficiario: { id: string; nombre: string | null };
  referencia: string | null;
  referenciaDeOrigen: string | null;
  porPagar: string | null;
  puedePagar: boolean;
  /** La autorizó quien pregunta: la paga otra persona. */
  propia: boolean;
  /** Cambió la resolución o a quién se entrega: hay que quitar el traslado y pedir otro. */
  yaNoSirve: boolean;
}

export interface RetencionesPorEntregarDto {
  lineas: RetencionDto[];
  reasignaciones: ReasignacionPorPagarDto[];
  faltaInformar: FaltaInformarDto[];
  sinComprobante: PagoSinComprobanteDto[];
  /** `planilla.embargos.dias_para_resolver_disputa`. */
  plazoEnDias: number;
  /** La suma de lo visible por pagar. */
  totalPorPagar: string | null;
  /** Hay retenido que no se ve: no se dice cuánto ni de quién. */
  incompleto: boolean;
  sinExcepcion: boolean;
}
