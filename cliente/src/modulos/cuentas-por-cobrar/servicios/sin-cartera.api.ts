import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type { PendienteSinCartera, SeleccionSinCartera } from './tipos-de-sin-cartera';

const RUTA = '/cuentas-por-cobrar/sin-cartera';

export class ApiSinCartera {
  constructor(private readonly http: ClienteHttp) {}

  listar() {
    return this.http.obtener<PendienteSinCartera[]>(RUTA);
  }

  ingresar(documentos: SeleccionSinCartera[]) {
    return this.http.crear<{ ingresados: number }>(`${RUTA}/ingresar`, { documentos });
  }
}

export const apiSinCartera = new ApiSinCartera(clienteHttp);
