import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

const RUTA = '/produccion/pregunta-de-costos';

export class ApiCostos {
  constructor(private readonly http: ClienteHttp) {}

  /** Si todavía falta decidir si los sueldos y el gas entran al costo. */
  pregunta() {
    return this.http.obtener<{ preguntar: boolean }>(RUTA);
  }

  contestar(incluir: boolean) {
    return this.http.crear<void>(RUTA, { incluir });
  }
}

export const apiCostos = new ApiCostos(clienteHttp);
