import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

/** Lo que pasó al volver a procesar lo pendiente de toda la empresa. */
export interface ResultadoDeReproceso {
  revisados: number;
  contabilizados: number;
  sinPartida: number;
  anterioresAlInicio: number;
  conError: number;
}

export class ApiHechos {
  constructor(private readonly http: ClienteHttp) {}

  /** Vuelve a procesar todo lo que está con error, pendiente o sin procesar. */
  reprocesar() {
    return this.http.crear<ResultadoDeReproceso>('/contabilidad/hechos/reprocesar', {});
  }
}

export const apiHechos = new ApiHechos(clienteHttp);
