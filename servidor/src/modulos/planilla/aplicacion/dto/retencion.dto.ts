import type { AvisoDePago } from '../../dominio/pagos/avisos-de-pago.js';
import type { ClaseDeDescuento } from '../../dominio/datos-de-descuento.js';
import type { Impedimento, Situacion } from '../../dominio/embargos/partes-de-la-retencion.js';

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
  trabajador: { id: string; nombre: string | null };
  descuentoId: string;
  clase: ClaseDeDescuento;
  referencia: string | null;
  beneficiario: { id: string | null; nombre: string | null };
  localidadId: string;
  grupoDePagoId: string;
  retenido: string | null;
  pagado: string | null;
  devuelto: string | null;
  enDisputa: string | null;
  porPagar: string | null;
  sinDisputa: ParteDto;
  liberada: ParteDto;
  /** Una liberación que no se paga en parte, con lo que hoy suelta su resolución; el pago la rechaza igual. */
  liberacionFrenada: (AvisoDePago & { seLiberaHoy: string | null }) | null;
  situacion: Situacion | null;
  urgente: boolean;
  impedimento: Impedimento | null;
  avisos: AvisoDePago[];
}

export interface RetencionesPorEntregarDto {
  lineas: RetencionDto[];
  /** La suma de lo visible por pagar. */
  totalPorPagar: string | null;
  /** Hay retenido que no se ve: no se dice cuánto ni de quién. */
  incompleto: boolean;
  sinExcepcion: boolean;
}
