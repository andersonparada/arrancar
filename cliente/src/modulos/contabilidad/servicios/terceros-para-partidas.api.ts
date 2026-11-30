import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

/** Del tercero solo lo que hace falta para elegirlo en una línea. */
export interface TerceroElegible {
  id: string;
  nombreMostrar: string;
}

/** Los terceros activos de la cuenta, para el selector de las líneas (pide el permiso `terceros.ver`). */
export class ApiTercerosParaPartidas {
  constructor(private readonly http: ClienteHttp) {}

  listar() {
    return this.http.obtener<TerceroElegible[]>('/terceros', { activo: true });
  }
}

export const apiTercerosParaPartidas = new ApiTercerosParaPartidas(clienteHttp);
