import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

/** Una caja tal como se necesita para elegirla en una forma de venta o en una numeración. */
export interface CajaParaElegir {
  id: string;
  nombre: string;
  /** Si el servidor no la manda, se toma como activa. */
  activa?: boolean;
}

/**
 * Las cajas que quien pregunta puede ver, solo para elegirlas. Las cajas llegan con VCJ-2: mientras no existan, la
 * lectura falla y las pantallas lo explican en vez de ofrecer una lista vacía.
 */
export class ApiCajasParaElegir {
  constructor(private readonly http: ClienteHttp) {}

  listar() {
    return this.http.obtener<CajaParaElegir[]>('/cuentas-por-cobrar/cajas');
  }
}

export const apiCajasParaElegir = new ApiCajasParaElegir(clienteHttp);
