import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { DocumentoPorCobrar } from '../../dominio/documento-por-cobrar.js';
import type { FilaDeDocumento, OrigenDeLoDevuelto } from '../puertos/puertos-de-consultas.js';

/** El documento como viaja en la API y en la auditoría; el dinero va como texto con dos decimales. */
export interface DatosDeDocumentoDto {
  id: string;
  origen: string;
  documentoId: string | null;
  clase: string;
  tipo: string;
  clienteId: string;
  serie: string | null;
  numero: string;
  documentoAfectadoId: string | null;
  fechaEmision: string;
  /** El día en que entró desde «Por cobrar sin cartera»; nulo en los demás. */
  ingresadoEl: string | null;
  vencimiento: string | null;
  total: string;
  contrasenaDelCliente: string | null;
  fechaDeContrasena: string | null;
  fechaProbableDePago: string | null;
  estado: string;
  /** Solo lo devuelto de un cheque rechazado: el recibo de ese cheque. */
  reciboDeOrigen: string | null;
}

/** Lo anterior con el cliente y lo que se calcula al leer. */
export interface DocumentoPorCobrarDto extends DatosDeDocumentoDto {
  clienteNombre: string;
  aplicado: string;
  saldo: string;
  /** Solo en un saldo inicial: lo cobrado o rebajado antes de la fecha de inicio; nulo en los demás. */
  rebajadoAntesDelInicio: string | null;
  /** Un cargo vigente con saldo cuyo vencimiento ya pasó. */
  vencido: boolean;
  /** Solo en la ficha de lo devuelto de un cheque rechazado. */
  loDevuelto?: OrigenDeLoDevuelto | null;
}

export function datosDeDocumentoDto(documento: DocumentoPorCobrar): DatosDeDocumentoDto {
  return {
    id: documento.id,
    origen: documento.origen,
    documentoId: documento.documentoId,
    clase: documento.clase,
    tipo: documento.tipo,
    clienteId: documento.clienteId,
    serie: documento.serie,
    numero: documento.numero,
    documentoAfectadoId: documento.documentoAfectadoId,
    fechaEmision: documento.fechaEmision,
    ingresadoEl: documento.ingresadoEl,
    vencimiento: documento.vencimiento,
    total: deCentavos(documento.totalCentavos),
    contrasenaDelCliente: documento.contrasenaDelCliente,
    fechaDeContrasena: documento.fechaDeContrasena,
    fechaProbableDePago: documento.fechaProbableDePago,
    estado: documento.estado,
    reciboDeOrigen: documento.reciboDeOrigen ?? null,
  };
}

export function dtoDeFila(fila: FilaDeDocumento, hoy: string) {
  const { documento, clienteNombre, aplicadoCentavos, saldoCentavos, rebajadoAntesCentavos = null } = fila;
  const vencido =
    documento.estado === 'vigente' &&
    documento.clase === 'cargo' &&
    saldoCentavos > 0 &&
    documento.vencimiento !== null &&
    documento.vencimiento < hoy;
  return {
    ...datosDeDocumentoDto(documento),
    clienteNombre,
    aplicado: deCentavos(aplicadoCentavos),
    saldo: deCentavos(saldoCentavos),
    rebajadoAntesDelInicio: rebajadoAntesCentavos === null ? null : deCentavos(rebajadoAntesCentavos),
    vencido,
  } satisfies DocumentoPorCobrarDto;
}

export interface PaginaDeDocumentosPorCobrarDto {
  elementos: DocumentoPorCobrarDto[];
  total: number;
  pagina: number;
  limite: number;
}
