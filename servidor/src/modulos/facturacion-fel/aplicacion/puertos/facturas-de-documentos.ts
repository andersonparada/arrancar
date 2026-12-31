import type {
  DuenoDeSolicitud,
  SolicitudDelDocumento,
} from '../../../core/contratos/facturacion-fel-ordenes.contratos.js';

export type SolicitudConArchivos = Omit<SolicitudDelDocumento, 'tienePdf' | 'tieneXml'> & {
  pdfArchivoId: string | null;
  xmlArchivoId: string | null;
};

export interface FacturasDeDocumentos {
  /** De esas autorizaciones, las de una rechazada que ya tiene su sustituta certificada. */
  sustituidas(autorizaciones: string[]): Promise<{ autorizacion: string; sustituta: string }[]>;
  /** La solicitud más nueva del documento; de emisión, si no se dice otra. */
  ultima(dueno: DuenoDeSolicitud, operacion?: 'emitir' | 'anular'): Promise<SolicitudConArchivos | null>;
}
