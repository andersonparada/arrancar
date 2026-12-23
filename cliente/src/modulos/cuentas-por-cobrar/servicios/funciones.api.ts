import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type { CambioDeFunciones, Funciones } from './tipos-de-funciones';

const RUTA = '/cuentas-por-cobrar/funciones';

/** Lo que la empresa enciende de Ventas y cobros (permiso `funciones.configurar`). */
export class ApiFunciones {
  constructor(private readonly http: ClienteHttp) {}

  obtener() {
    return this.http.obtener<Funciones>(RUTA);
  }

  cambiar(cambio: CambioDeFunciones) {
    return this.http.reemplazar<Funciones & { avisos?: string[] }>(RUTA, cambio);
  }
}

export const apiFunciones = new ApiFunciones(clienteHttp);
