import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { ConstanciaRecibida } from '../../dominio/retenciones/constancia-recibida.js';
import {
  NOMBRES_DE_REGLAS_DE_RETENCION,
  type ImpuestoRetenido,
  type OrigenDeRetencion,
  type ReglaDeRetencion,
} from '../../dominio/retenciones/reglas-de-retencion.js';
import {
  estadoVisibleDe,
  type EstadoVisibleDeRetencion,
  type RetencionRecibida,
} from '../../dominio/retenciones/retencion-recibida.js';

/** Una retención recibida; el dinero, como texto con dos decimales. */
export interface RetencionRecibidaDto {
  id: string;
  documentoId: string | null;
  clienteId: string;
  regla: ReglaDeRetencion;
  nombreDeLaRegla: string;
  impuesto: ImpuestoRetenido;
  origen: OrigenDeRetencion;
  referenciaDeSaldoInicial: string | null;
  /** La fecha de la factura o del documento de saldo inicial. */
  fechaDelDocumento: string | null;
  base: string;
  /** En porcentaje (`15.00`); nulo en el ISR por escalones. */
  porcentaje: string | null;
  montoPropuesto: string;
  monto: string;
  motivoDelAjuste: string | null;
  esIndebida: boolean;
  constanciaId: string | null;
  periodoDeAplicacion: string;
  descontadaEn: string | null;
  cobroId: string | null;
  estado: 'vigente' | 'anulada';
  /** Lo que ve el usuario, deducido de las demás columnas. */
  estadoVisible: EstadoVisibleDeRetencion;
}

export interface ConstanciaRecibidaDto {
  id: string;
  clienteId: string;
  impuesto: ImpuestoRetenido;
  numero: string;
  fecha: string;
  total: string;
  tieneArchivo: boolean;
  esElDocumento: boolean;
  estado: 'vigente' | 'anulada';
}

export interface ConstanciaConRetencionesDto extends ConstanciaRecibidaDto {
  retenciones: RetencionRecibidaDto[];
}

/** Lo que responden las acciones sobre una retención o una constancia: el resultado y lo que debe saber el usuario. */
export interface ResultadoConAvisosDto<T> {
  resultado: T;
  avisos: string[];
}

const porcentajeEnTexto = (centesimas: number | null): string | null =>
  centesimas === null ? null : deCentavos(centesimas);

export function retencionADto(retencion: RetencionRecibida): RetencionRecibidaDto {
  return {
    id: retencion.id,
    documentoId: retencion.documentoId,
    clienteId: retencion.clienteId,
    regla: retencion.regla,
    nombreDeLaRegla: NOMBRES_DE_REGLAS_DE_RETENCION[retencion.regla],
    impuesto: retencion.impuesto,
    origen: retencion.origen,
    referenciaDeSaldoInicial: retencion.referenciaDeSaldoInicial,
    fechaDelDocumento: retencion.fechaDelDocumento,
    base: deCentavos(retencion.base),
    porcentaje: porcentajeEnTexto(retencion.porcentaje),
    montoPropuesto: deCentavos(retencion.montoPropuesto),
    monto: deCentavos(retencion.monto),
    motivoDelAjuste: retencion.motivoDelAjuste,
    esIndebida: retencion.esIndebida,
    constanciaId: retencion.constanciaId,
    periodoDeAplicacion: retencion.periodoDeAplicacion,
    descontadaEn: retencion.descontadaEn,
    cobroId: retencion.cobroId,
    estado: retencion.estado,
    estadoVisible: estadoVisibleDe(retencion),
  };
}

export function constanciaADto(constancia: ConstanciaRecibida): ConstanciaRecibidaDto {
  return {
    id: constancia.id,
    clienteId: constancia.clienteId,
    impuesto: constancia.impuesto,
    numero: constancia.numero,
    fecha: constancia.fecha,
    total: deCentavos(constancia.total),
    tieneArchivo: constancia.archivoId !== null,
    esElDocumento: constancia.esElDocumento,
    estado: constancia.estado,
  };
}

export function constanciaConRetenciones(
  constancia: ConstanciaRecibida,
  retenciones: readonly RetencionRecibida[],
): ConstanciaConRetencionesDto {
  return { ...constanciaADto(constancia), retenciones: retenciones.map(retencionADto) };
}
