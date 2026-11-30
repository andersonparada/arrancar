import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

/** De una localidad o departamento solo lo que hace falta para elegirlo como centro de costo. */
export interface CentroElegible {
  id: string;
  nombre: string;
  activo: boolean;
}

/** Localidades y departamentos de la empresa (piden `empresas.localidades.ver` y `empresas.departamentos.ver`). */
export class ApiCentrosParaPartidas {
  constructor(private readonly http: ClienteHttp) {}

  localidades() {
    return this.http.obtener<CentroElegible[]>('/empresas/localidades');
  }

  departamentos() {
    return this.http.obtener<CentroElegible[]>('/empresas/departamentos');
  }
}

export const apiCentrosParaPartidas = new ApiCentrosParaPartidas(clienteHttp);
