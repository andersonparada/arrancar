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
export type DuenoDeDocumento = 'baja' | 'compra' | 'venta' | 'traslado';

/** Un papel que respalda una baja, una compra, una venta o un traslado. */
export interface DocumentoDeRespaldo {
  id: string;
  clase: ClaseDeDocumento;
  numero: string;
  fecha: string;
  emitidoPor: string;
  /** El archivo (PDF o foto) del papel; nulo mientras no se suba. */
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
  traslado: '/ganaderia/traslados',
};

export class ApiDocumentosDeRespaldo {
  constructor(private readonly http: ClienteHttp) {}

  listar(dueno: DuenoDeDocumento, id: string) {
    return this.http.obtener<DocumentoDeRespaldo[]>(`${RAIZ[dueno]}/${id}/documentos`);
  }

  agregar(dueno: DuenoDeDocumento, id: string, datos: DatosDeDocumento) {
    return this.http.crear<DocumentoDeRespaldo>(`${RAIZ[dueno]}/${id}/documentos`, datos);
  }

  /** Sube o reemplaza el archivo de un papel. */
  subirArchivo(dueno: DuenoDeDocumento, papel: { id: string; documentoId: string }, archivo: File) {
    const ruta = `${RAIZ[dueno]}/${papel.id}/documentos/${papel.documentoId}/archivo`;
    return this.http.subir<DocumentoDeRespaldo>(ruta, archivo);
  }

  /** Dónde se abre; `version` (el id del archivo) hace que el navegador pida el nuevo al reemplazarlo. */
  direccionDelArchivo(dueno: DuenoDeDocumento, id: string, documento: DocumentoDeRespaldo): string {
    return `/api${RAIZ[dueno]}/${id}/documentos/${documento.id}/archivo?v=${documento.archivoId}`;
  }

  quitar(dueno: DuenoDeDocumento, id: string, documentoId: string) {
    return this.http.eliminar(`${RAIZ[dueno]}/${id}/documentos/${documentoId}`);
  }
}

export const apiDocumentosDeRespaldo = new ApiDocumentosDeRespaldo(clienteHttp);
