import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

export type EstadoDePeriodo = 'abierto' | 'cerrado' | 'definitivo';

/** Un mes del ejercicio (1 a 12) o el período 13 de cierre, con su estado. */
export interface Periodo {
  ejercicio: number;
  mes: number;
  desde: string;
  hasta: string;
  estado: EstadoDePeriodo;
}

export interface EstadoDeLosPeriodos {
  periodos: Periodo[];
}

export class ApiPeriodos {
  constructor(private readonly http: ClienteHttp) {}

  /** Los períodos que existen y su estado. */
  listar() {
    return this.http.obtener<EstadoDeLosPeriodos>('/contabilidad/periodos');
  }
}

export const apiPeriodos = new ApiPeriodos(clienteHttp);
