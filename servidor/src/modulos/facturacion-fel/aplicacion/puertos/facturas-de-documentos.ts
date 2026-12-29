import type {
  DuenoDeSolicitud,
  SolicitudDelDocumento,
} from '../../../core/contratos/facturacion-fel-ordenes.contratos.js';

export type SolicitudConArchivos = Omit<SolicitudDelDocumento, 'tienePdf' | 'tieneXml'> & {
  pdfArchivoId: string | null;
  xmlArchivoId: string | null;
};

export interface FacturasDeDocumentos {
  /** La solicitud de emisión más nueva del documento. */
  ultima(dueno: DuenoDeSolicitud): Promise<SolicitudConArchivos | null>;
}
