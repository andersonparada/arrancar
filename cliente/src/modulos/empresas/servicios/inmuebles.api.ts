import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import { intercambioDe } from '@/modulos/core/servicios/intercambio';

/** Inmueble tal como lo manda el servidor. */
export interface Inmueble {
  id: string;
  nombre: string;
  situacionRegistral: 'inscrito' | 'posesorio';
  registro: 'general' | 'segundo' | null;
  numeroDeFinca: string | null;
  folio: string | null;
  libro: string | null;
  departamentoRegistral: string | null;
  documentoPosesorio: string | null;
  titulacionSupletoriaEnTramite: boolean;
  titularidad: 'propia' | 'copropiedad' | 'de_tercero';
  porcentajeDeCopropiedad: string | null;
  titular: string | null;
  matriculaFiscal: string | null;
  administraIusi: 'dicabi' | 'municipalidad' | null;
  codigoCatastral: string | null;
  departamentoCodigo: string | null;
  municipioCodigo: string | null;
  direccion: string | null;
  superficieRegistralM2: string | null;
  cantidadOriginal: string | null;
  unidadOriginal: 'm2' | 'hectarea' | 'manzana' | 'cuerda' | 'vara_cuadrada' | 'caballeria' | null;
  varasPorLadoDeCuerda: number | null;
  localidadId: string | null;
  observaciones: string | null;
  activo: boolean;
  localidadNombre: string | null;
  /** La escritura (PDF o foto); se sube con su propia acción, no con el formulario. */
  escrituraArchivoId: string | null;
}

export type DatosInmueble = Omit<Inmueble, 'id' | 'localidadNombre' | 'activo' | 'escrituraArchivoId'>;

const RUTA = '/empresas/inmuebles';

export class ApiInmuebles {
  constructor(private readonly http: ClienteHttp) {}

  /** Exportar e importar en Excel. */
  get intercambio() {
    return intercambioDe(this.http, RUTA);
  }

  listar() {
    return this.http.obtener<Inmueble[]>(RUTA);
  }

  obtener(id: string) {
    return this.http.obtener<Inmueble>(`${RUTA}/${id}`);
  }

  crear(datos: DatosInmueble) {
    return this.http.crear<Inmueble>(RUTA, datos);
  }

  actualizar(id: string, datos: DatosInmueble) {
    return this.http.reemplazar<Inmueble>(`${RUTA}/${id}`, datos);
  }

  inactivar(id: string) {
    return this.http.crear<Inmueble>(`${RUTA}/${id}/inactivar`, {});
  }

  reactivar(id: string) {
    return this.http.crear<Inmueble>(`${RUTA}/${id}/reactivar`, {});
  }

  eliminar(id: string) {
    return this.http.eliminar(`${RUTA}/${id}`);
  }

  /** Sube la escritura, o reemplaza la que tenía. */
  subirEscritura(id: string, archivo: File) {
    return this.http.subir<Inmueble>(`${RUTA}/${id}/escritura`, archivo);
  }

  /** Desde donde se abre la escritura en otra pestaña (la sesión viaja en la cookie). */
  direccionDeLaEscritura(id: string): string {
    return `/api${RUTA}/${id}/escritura`;
  }
}

export const apiInmuebles = new ApiInmuebles(clienteHttp);
