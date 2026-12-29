import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

export interface VentaSinFactura {
  ventaId: string;
  numero: number;
  fechaDeEntrega: string;
  nombreDelCliente: string;
  estadoFiscal: string;
  total: string;
  iva: string;
  ivaExigible: string;
  todaviaNoExigible: boolean;
  ajustada: boolean;
}

const RUTA = '/cuentas-por-cobrar/ventas-sin-factura';

export class ApiVentasSinFactura {
  constructor(private readonly http: ClienteHttp) {}

  listar(mes: string) {
    return this.http.obtener<VentaSinFactura[]>(`${RUTA}?mes=${encodeURIComponent(mes)}`);
  }

  confirmar(mes: string) {
    return this.http.crear<{ ajustadas: number }>(`${RUTA}/confirmar`, { mes });
  }
}

export const apiVentasSinFactura = new ApiVentasSinFactura(clienteHttp);
