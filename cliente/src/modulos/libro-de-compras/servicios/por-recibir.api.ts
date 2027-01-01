import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

/** Lo que Inventarios aún espera recibir de las facturas; solo se pide con ese módulo encendido. */
export class ApiPorRecibirEnBodega {
  constructor(private readonly http: ClienteHttp) {}

  listar() {
    return this.http.obtener<{ lineas: { documentoId: string }[] }>('/inventarios/por-recibir');
  }
}

export const apiPorRecibirEnBodega = new ApiPorRecibirEnBodega(clienteHttp);
