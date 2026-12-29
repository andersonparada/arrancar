import type {
  DuenoDeSolicitud,
  SolicitudDelDocumento,
} from '../../../core/contratos/facturacion-fel-ordenes.contratos.js';

export type SolicitudConArchivos = Omit<SolicitudDelDocumento, 'tienePdf' | 'tieneXml'> & {
  pdfArchivoId: string | null;
  xmlArchivoId: string | null;
};

export interface FacturasDeDocumentos {
  /** La solicitud más nueva del documento; de emisión, si no se dice otra. */
  ultima(dueno: DuenoDeSolicitud, operacion?: 'emitir' | 'anular'): Promise<SolicitudConArchivos | null>;
}
