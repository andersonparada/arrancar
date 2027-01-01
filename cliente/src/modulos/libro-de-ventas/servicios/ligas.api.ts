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

  /** Con un día, trae además sus ventas para la factura del día; con el establecimiento, solo las de él. */
  porLigar(clienteId: string | null, fecha: string, delDia?: { dia?: string; localidadId?: string | null }) {
    const consulta = {
      fecha,
      ...(clienteId ? { clienteId } : {}),
      ...(delDia?.dia ? { dia: delDia.dia } : {}),
      ...(delDia?.dia && delDia.localidadId ? { localidadId: delDia.localidadId } : {}),
    };
    return this.http.obtener<VentasPorLigar>('/libro-de-ventas/documentos/ventas-por-ligar', consulta);
  }

  cubiertas(documentoId: string) {
    return this.http.obtener<VentaCubierta[]>(`/cuentas-por-cobrar/ventas/de-la-factura/${documentoId}`);
  }
}

export const apiLigas = new ApiLigas(clienteHttp);
