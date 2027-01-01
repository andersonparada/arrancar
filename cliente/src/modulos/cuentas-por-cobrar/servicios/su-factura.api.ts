import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type { TipoDeFactura, TiposDeFactura } from './tipos-de-venta-con-factura';
import type { Venta } from './ventas.api';

/** Solo los datos de la factura: cliente, renglones y total salen de la venta. */
export interface SuFacturaPedida {
  tipoDte: TipoDeFactura;
  serie: string;
  numero: string;
  autorizacion: string;
  fechaDeEmision: string;
  tipoConfirmado?: boolean;
  fechaDelImpuesto?: string;
  motivoDelImpuesto?: string;
}

const RUTA = '/cuentas-por-cobrar/ventas';

/** «Registrar su factura»: la factura hecha fuera de una venta ya anotada (D1-i). */
export class ApiSuFactura {
  constructor(private readonly http: ClienteHttp) {}

  registrar(ventaId: string, factura: SuFacturaPedida) {
    return this.http.crear<Venta>(`${RUTA}/${ventaId}/registrar-factura`, factura);
  }

  tipos(ventaId: string, fecha: string) {
    return this.http.obtener<TiposDeFactura>(`${RUTA}/${ventaId}/tipos-de-factura`, { fecha });
  }
}

export const apiSuFactura = new ApiSuFactura(clienteHttp);
