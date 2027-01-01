import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type { VentasPorLigar } from '@/modulos/core/utilidades/ventas-anotadas';

/** Las ventas anotadas sin factura que se pueden elegir desde «Venta con factura» (VCJ-9). */
export class ApiLigas {
  constructor(private readonly http: ClienteHttp) {}

  porLigar(clienteId: string, fecha: string) {
    return this.http.obtener<VentasPorLigar>('/cuentas-por-cobrar/ventas/por-ligar', { clienteId, fecha });
  }
}

export const apiLigas = new ApiLigas(clienteHttp);
