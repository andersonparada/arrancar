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
  /** Uno por producto que se vendió sin concepto de ingreso. */
  conceptos?: ConceptoPedido[];
}

export interface ConceptoPedido {
  productoId: string;
  conceptoDeIngresoId: string;
}

export interface ProductoPorElegir {
  productoId: string;
  nombre: string;
  tipo: 'bien' | 'servicio';
  propuestoId: string | null;
  esElDeHoy: boolean;
  conceptos: { id: string; nombre: string; otraCuenta: boolean }[];
}

/** Un concepto con el que se vendió y que hoy está inactivo. */
export interface ConceptoInactivo {
  conceptoId: string;
  nombre: string;
  productos: string[];
}

const RUTA = '/cuentas-por-cobrar/ventas';

/** «Registrar su factura»: la factura hecha fuera de una venta ya anotada (D1-i). */
export class ApiSuFactura {
  constructor(private readonly http: ClienteHttp) {}

  registrar(ventaId: string, factura: SuFacturaPedida) {
    return this.http.crear<Venta>(`${RUTA}/${ventaId}/registrar-factura`, factura);
  }

  conceptos(ventaId: string) {
    return this.http.obtener<{ productos: ProductoPorElegir[]; inactivos: ConceptoInactivo[] }>(
      `${RUTA}/${ventaId}/conceptos-de-la-factura`,
    );
  }

  tipos(ventaId: string, fecha: string) {
    return this.http.obtener<TiposDeFactura>(`${RUTA}/${ventaId}/tipos-de-factura`, { fecha });
  }
}

export const apiSuFactura = new ApiSuFactura(clienteHttp);
