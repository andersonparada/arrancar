import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type { Documento } from './documentos.api';

/** Lo que se manda para devolver a la bodega parte de una salida a obra (U-7). */
export interface DatosDeDevolucionDeObra {
  fecha: string;
  observaciones: string | null;
  renglones: { movimientoDeSalidaId: string; cantidad: string; unidadId: string | null }[];
}

export class ApiDevolucionesDeObra {
  constructor(private readonly http: ClienteHttp) {}

  registrar(datos: DatosDeDevolucionDeObra) {
    return this.http.crear<Documento>('/inventarios/devoluciones-de-obra', datos);
  }
}

export const apiDevolucionesDeObra = new ApiDevolucionesDeObra(clienteHttp);
