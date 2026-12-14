import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import { intercambioDe } from '@/modulos/core/servicios/intercambio';

export type RepeticionDeFiesta = 'anual' | 'unica';

/** Lo que se escribe de una fiesta local. */
export interface DatosDeFiestaLocal {
  localidadId: string;
  nombre: string;
  repeticion: RepeticionDeFiesta;
  mes: number | null;
  dia: number | null;
  fecha: string | null;
  medioDia: boolean;
  activo: boolean;
}

/** Fiesta local tal como la manda el servidor. */
export interface FiestaLocal extends DatosDeFiestaLocal {
  id: string;
  localidadNombre: string;
}

/** Una localidad de la empresa, para elegirla. */
export interface LocalidadParaFiesta {
  id: string;
  nombre: string;
  activo: boolean;
}

const RUTA = '/planilla/fiestas-locales';

export class ApiFiestasLocales {
  constructor(private readonly http: ClienteHttp) {}

  /** Exportar e importar en Excel. */
  get intercambio() {
    return intercambioDe(this.http, RUTA);
  }

  listar() {
    return this.http.obtener<FiestaLocal[]>(RUTA);
  }

  crear(datos: DatosDeFiestaLocal) {
    return this.http.crear<FiestaLocal>(RUTA, datos);
  }

  actualizar(id: string, datos: DatosDeFiestaLocal) {
    return this.http.reemplazar<FiestaLocal>(`${RUTA}/${id}`, datos);
  }

  eliminar(id: string) {
    return this.http.eliminar(`${RUTA}/${id}`);
  }

  /** Las localidades de la empresa (exige `empresas.localidades.ver`). */
  localidades() {
    return this.http.obtener<LocalidadParaFiesta[]>('/empresas/localidades');
  }
}

export const apiFiestasLocales = new ApiFiestasLocales(clienteHttp);
