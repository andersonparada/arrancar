import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

export type ClaseDeDocumento =
  | 'guia_de_movilizacion'
  | 'acta_notarial'
  | 'acta_administrativa'
  | 'informe_veterinario'
  | 'certificacion_de_denuncia'
  | 'orden_o_acta_del_maga'
  | 'carta_de_venta'
  | 'certificado'
  | 'otro';

/** De quién cuelga un documento de respaldo: la ruta del servidor y el permiso de cada dueño. */
export type DuenoDeDocumento = 'baja' | 'compra' | 'venta';

/** Un papel que respalda una baja, una compra o una venta. */
export interface DocumentoDeRespaldo {
  id: string;
  clase: ClaseDeDocumento;
  numero: string;
  fecha: string;
  emitidoPor: string;
  /** El archivo llega con GAN-AR; hasta entonces es nulo. */
  archivoId: string | null;
}

export interface DatosDeDocumento {
  clase: ClaseDeDocumento;
  numero: string;
  fecha: string;
  emitidoPor: string;
}

const RAIZ: Record<DuenoDeDocumento, string> = {
  baja: '/ganaderia/bajas',
  compra: '/ganaderia/compras',
  venta: '/ganaderia/ventas',
};

export class ApiDocumentosDeRespaldo {
  constructor(private readonly http: ClienteHttp) {}

  listar(dueno: DuenoDeDocumento, id: string) {
    return this.http.obtener<DocumentoDeRespaldo[]>(`${RAIZ[dueno]}/${id}/documentos`);
  }

  agregar(dueno: DuenoDeDocumento, id: string, datos: DatosDeDocumento) {
    return this.http.crear<DocumentoDeRespaldo>(`${RAIZ[dueno]}/${id}/documentos`, datos);
  }

  quitar(dueno: DuenoDeDocumento, id: string, documentoId: string) {
    return this.http.eliminar(`${RAIZ[dueno]}/${id}/documentos/${documentoId}`);
  }
}

export const apiDocumentosDeRespaldo = new ApiDocumentosDeRespaldo(clienteHttp);
