import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

export type ClaveDeReporte = 'ordenes' | 'sin-factura' | 'diferencias' | 'sin-orden';
export type CualesOrdenes = 'pendientes' | 'atrasadas' | 'todas';

export interface ColumnaDeReporte {
  titulo: string;
  tipo: 'texto' | 'fecha' | 'numero' | 'monto';
}

export interface ReporteDeCompras {
  titulo: string;
  periodo: { desde: string | null; hasta: string };
  columnas: ColumnaDeReporte[];
  filas: (string | null)[][];
  notas: string[];
}

/** Lo que se le manda al servidor; las fechas solo en los reportes que las usan. */
export interface ConsultaDeReporte {
  cuales?: CualesOrdenes;
  desde?: string;
  hasta?: string;
}

/** Los reportes de órdenes de compra. */
export class ApiReportesDeCompras {
  constructor(private readonly http: ClienteHttp = clienteHttp) {}

  obtener = (reporte: ClaveDeReporte, consulta: ConsultaDeReporte) =>
    this.http.obtener<ReporteDeCompras>(`/compras/reportes/${reporte}`, { ...consulta });

  exportar = (reporte: ClaveDeReporte, consulta: ConsultaDeReporte) =>
    this.http.descargar(`/compras/reportes/${reporte}/exportar`, { ...consulta });
}

export const apiReportesDeCompras = new ApiReportesDeCompras();
