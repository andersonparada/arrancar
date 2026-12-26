import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type {
  DatosDePagoDeRetencion,
  DestinoDeRetencion,
  PagoDeRetencion,
  RetencionesPorEntregar,
} from './retenciones.tipos';

export type * from './retenciones.tipos';

const RUTA = '/planilla/retenciones';
const PAGOS = `${RUTA}/pagos`;

/** Lo retenido para terceros y su entrega. */
export class ApiRetenciones {
  constructor(private readonly http: ClienteHttp) {}

  porEntregar() {
    return this.http.obtener<RetencionesPorEntregar>(RUTA);
  }

  /** A quién se entrega hoy lo de una orden; no se puede escribir. */
  destino(descuentoId: string) {
    return this.http.obtener<DestinoDeRetencion>(`${RUTA}/destino`, { descuentoId });
  }

  pagar(datos: DatosDePagoDeRetencion) {
    return this.http.crear<PagoDeRetencion>(PAGOS, datos);
  }

  /** Con `descuentoId`, solo los de esa orden de embargo. */
  pagos(descuentoId?: string) {
    return this.http.obtener<PagoDeRetencion[]>(PAGOS, descuentoId ? { descuentoId } : {});
  }

  pago(id: string) {
    return this.http.obtener<PagoDeRetencion>(`${PAGOS}/${id}`);
  }

  anotarComprobante(id: string, comprobante: { numero: string; fecha: string }) {
    return this.http.reemplazar<PagoDeRetencion>(`${PAGOS}/${id}/comprobante`, comprobante);
  }

  anular(id: string, datos: { motivo: string; fecha?: string }) {
    return this.http.crear<PagoDeRetencion>(`${PAGOS}/${id}/anular`, datos);
  }
}

export const apiRetenciones = new ApiRetenciones(clienteHttp);
