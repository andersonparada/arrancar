import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type { VentasPorLigar } from '@/modulos/core/utilidades/ventas-anotadas';

/** Las ventas anotadas sin factura que se pueden elegir desde «Venta con factura» (VCJ-9). */
export class ApiLigas {
  constructor(private readonly http: ClienteHttp) {}

  /** Con un día, trae además sus ventas para la factura del día; con el establecimiento, solo las de él. */
  porLigar(clienteId: string, fecha: string, delDia?: { dia?: string; localidadId?: string | null }) {
    return this.http.obtener<VentasPorLigar>('/cuentas-por-cobrar/ventas/por-ligar', {
      clienteId,
      fecha,
      ...(delDia?.dia ? { dia: delDia.dia } : {}),
      ...(delDia?.dia && delDia.localidadId ? { localidadId: delDia.localidadId } : {}),
    });
  }
}

export const apiLigas = new ApiLigas(clienteHttp);
