import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type { PendienteSinCartera, ResultadoDeIngresar, SeleccionSinCartera, SinAclarar } from './tipos-de-sin-cartera';

const RUTA = '/cuentas-por-cobrar/sin-cartera';

export class ApiSinCartera {
  constructor(private readonly http: ClienteHttp) {}

  listar() {
    return this.http.obtener<PendienteSinCartera[]>(RUTA);
  }

  porAclarar() {
    return this.http.obtener<SinAclarar>(`${RUTA}/por-aclarar`);
  }

  ingresar(documentos: SeleccionSinCartera[]) {
    return this.http.crear<ResultadoDeIngresar>(`${RUTA}/ingresar`, { documentos });
  }
}

export const apiSinCartera = new ApiSinCartera(clienteHttp);
