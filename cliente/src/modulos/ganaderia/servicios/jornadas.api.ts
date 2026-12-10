import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

export type ActividadDeJornada =
  'pesaje' | 'sanidad' | 'palpacion' | 'servicios' | 'aretear' | 'destete' | 'conteo' | 'mixta';

/** Una jornada de captura en serie (la Manga). */
export interface Jornada {
  id: string;
  fecha: string;
  localidadId: string;
  localidadNombre: string;
  loteId: string | null;
  loteNombre: string | null;
  actividad: ActividadDeJornada;
  responsable: string;
  observaciones: string | null;
  cerrada: boolean;
}

export interface DatosDeJornada {
  fecha: string;
  localidadId: string;
  loteId: string | null;
  actividad: ActividadDeJornada;
  responsable: string;
  observaciones: string | null;
}

const RUTA = '/ganaderia/jornadas';

export class ApiJornadas {
  constructor(private readonly http: ClienteHttp) {}

  obtener(id: string) {
    return this.http.obtener<Jornada>(`${RUTA}/${id}`);
  }

  abrir(datos: DatosDeJornada) {
    return this.http.crear<Jornada>(RUTA, datos);
  }

  cerrar(id: string) {
    return this.http.crear<Jornada>(`${RUTA}/${id}/cierre`, {});
  }
}

export const apiJornadas = new ApiJornadas(clienteHttp);
