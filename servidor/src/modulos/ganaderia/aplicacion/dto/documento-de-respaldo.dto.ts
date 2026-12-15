import type { ClaseDeDocumento } from '../../dominio/tipos-de-salida.js';

/** Un papel que respalda una baja, una compra, una venta o un traslado. */
export interface DocumentoDeRespaldoDto {
  id: string;
  clase: ClaseDeDocumento;
  numero: string;
  fecha: string;
  emitidoPor: string;
  /** El archivo (PDF o foto) del papel; nulo mientras no se suba. Se abre por la ruta de su dueño. */
  archivoId: string | null;
}

export interface SolicitudDeDocumentoDeRespaldo {
  clase: ClaseDeDocumento;
  numero: string;
  fecha: string;
  emitidoPor: string;
}
