import type { ClaseDeDocumento } from '../../dominio/tipos-de-salida.js';

/** Un papel que respalda una baja, una compra, una venta o un traslado. */
export interface DocumentoDeRespaldoDto {
  id: string;
  clase: ClaseDeDocumento;
  numero: string;
  fecha: string;
  emitidoPor: string;
  /** El archivo llega con GAN-AR; hasta entonces es nulo. */
  archivoId: string | null;
}

export interface SolicitudDeDocumentoDeRespaldo {
  clase: ClaseDeDocumento;
  numero: string;
  fecha: string;
  emitidoPor: string;
}
