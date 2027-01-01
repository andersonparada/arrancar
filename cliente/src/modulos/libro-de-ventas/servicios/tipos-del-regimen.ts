import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

/** Lo que dice el servidor sobre las facturas que caben en el régimen en una fecha de emisión. */
export interface TiposDelRegimen {
  propuesto: string | null;
  ofrecidos: string[];
  motivoSinTipos: string | null;
  /** Por cada código que no cabe pero se admite confirmándolo. */
  avisos: Record<string, string>;
  /** El mes de la fecha ya cerró en Contabilidad: se pide confirmar antes de registrar. */
  avisoDeMesCerrado?: string;
}

export class ApiTiposDelRegimen {
  constructor(private readonly http: ClienteHttp) {}

  deLaFecha(fecha: string) {
    return this.http.obtener<TiposDelRegimen>('/libro-de-ventas/documentos/tipos-de-factura', { fecha });
  }
}

export const apiTiposDelRegimen = new ApiTiposDelRegimen(clienteHttp);
