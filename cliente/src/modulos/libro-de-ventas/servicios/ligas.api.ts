import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type { VentasPorLigar } from '@/modulos/core/utilidades/ventas-anotadas';

/** Una venta anotada sin factura que cubre una factura del libro. */
export interface VentaCubierta {
  ventaId: string;
  numero: string;
  /** El día de la entrega. */
  fecha: string;
  total: string;
}

/** Las ventas anotadas sin factura, que son de Ventas y cobros (VCJ-9). */
export class ApiLigas {
  constructor(private readonly http: ClienteHttp) {}

  porLigar(clienteId: string | null, fecha: string) {
    const consulta = { fecha, ...(clienteId ? { clienteId } : {}) };
    return this.http.obtener<VentasPorLigar>('/libro-de-ventas/documentos/ventas-por-ligar', consulta);
  }

  cubiertas(documentoId: string) {
    return this.http.obtener<VentaCubierta[]>(`/cuentas-por-cobrar/ventas/de-la-factura/${documentoId}`);
  }
}

export const apiLigas = new ApiLigas(clienteHttp);
