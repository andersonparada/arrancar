import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import { intercambioDe } from '@/modulos/core/servicios/intercambio';

/** Fierro tal como lo manda el servidor. */
export interface Fierro {
  id: string;
  nombre: string;
  numeroDeRegistro: string | null;
  fechaDeRegistro: string | null;
  registradoEn: string | null;
  titular: string | null;
  activo: boolean;
  /** La foto o dibujo de la marca; nulo mientras no se suba. */
  imagenArchivoId: string | null;
  /** El documento del registro del fierro; nulo mientras no se suba. */
  documentoArchivoId: string | null;
}

export type ArchivoDeFierro = 'imagen' | 'documento';

export type DatosFierro = Omit<Fierro, 'id' | 'imagenArchivoId' | 'documentoArchivoId'>;

const RUTA = '/ganaderia/fierros';

export class ApiFierros {
  constructor(private readonly http: ClienteHttp) {}

  /** Exportar e importar en Excel. */
  get intercambio() {
    return intercambioDe(this.http, RUTA);
  }

  listar() {
    return this.http.obtener<Fierro[]>(RUTA);
  }

  obtener(id: string) {
    return this.http.obtener<Fierro>(`${RUTA}/${id}`);
  }

  crear(datos: DatosFierro) {
    return this.http.crear<Fierro>(RUTA, datos);
  }

  actualizar(id: string, datos: DatosFierro) {
    return this.http.reemplazar<Fierro>(`${RUTA}/${id}`, datos);
  }

  eliminar(id: string) {
    return this.http.eliminar(`${RUTA}/${id}`);
  }

  /** Sube o reemplaza la imagen o el documento. */
  subirArchivo(id: string, cual: ArchivoDeFierro, archivo: File) {
    return this.http.subir<Fierro>(`${RUTA}/${id}/${cual}`, archivo);
  }

  quitarArchivo(id: string, cual: ArchivoDeFierro) {
    return this.http.eliminar<Fierro>(`${RUTA}/${id}/${cual}`);
  }

  /** Dónde se abre; `version` (el id del archivo) hace que el navegador pida el nuevo al reemplazarlo. */
  direccionDelArchivo(id: string, cual: ArchivoDeFierro, version: string | null): string {
    return `/api${RUTA}/${id}/${cual}${version ? `?v=${version}` : ''}`;
  }
}

export const apiFierros = new ApiFierros(clienteHttp);
