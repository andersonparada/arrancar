import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type {
  CompensacionConDetalle,
  PropuestaDeCompensacion,
  SolicitudDeCompensacion,
} from './tipos-de-compensaciones';

export type * from './tipos-de-compensaciones';

const RUTA = '/cuentas-por-cobrar/compensaciones';

/** Compensar lo que se le debe a una persona o empresa con lo que ella debe. */
export class ApiCompensaciones {
  constructor(private readonly http: ClienteHttp) {}

  proponer(clienteId: string) {
    return this.http.obtener<PropuestaDeCompensacion>(`${RUTA}/propuesta`, { clienteId });
  }

  registrar(solicitud: SolicitudDeCompensacion) {
    return this.http.crear<CompensacionConDetalle>(RUTA, solicitud);
  }
}

export const apiCompensaciones = new ApiCompensaciones(clienteHttp);
