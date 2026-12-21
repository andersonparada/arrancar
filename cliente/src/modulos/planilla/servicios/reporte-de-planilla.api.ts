import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type { EstadoDePlanilla } from './planillas.api';

export type TipoDeConcepto = 'ingreso' | 'descuento' | 'aporte_patronal' | 'provision';

/** Un concepto que aparece en algún recibo: una columna del reporte. */
export interface ColumnaDelReporte {
  conceptoId: string;
  codigo: string;
  nombre: string;
  tipo: TipoDeConcepto;
}

/** Las sumas de un recibo o de toda la planilla, con dos decimales como texto. */
export interface SumasDelReporte {
  /** Por concepto: solo los conceptos que la fila tiene. */
  montos: Record<string, string>;
  devengado: string;
  descuentos: string;
  neto: string;
  aportes: string;
  provisiones: string;
}

export interface FilaDelReporte extends SumasDelReporte {
  reciboId: string;
  numero: number;
  codigoDelTrabajador: string;
  nombreDelTrabajador: string;
  diasPagados: string;
}

export interface ReporteDePlanilla {
  planilla: {
    numero: number;
    anio: number;
    desde: string;
    hasta: string;
    fechaDePago: string;
    estado: EstadoDePlanilla;
    grupo: string;
  };
  empresa: { nombre: string; nit: string | null };
  columnas: ColumnaDelReporte[];
  filas: FilaDelReporte[];
  totales: SumasDelReporte;
}

const RUTA_DEL_REPORTE = '/planilla/reportes/planilla-del-periodo';

/** El reporte de la planilla del período, su Excel y los recibos en PDF. */
export class ApiReporteDePlanilla {
  constructor(private readonly http: ClienteHttp) {}

  reporte(planillaId: string) {
    return this.http.obtener<ReporteDePlanilla>(`${RUTA_DEL_REPORTE}/${planillaId}`);
  }

  exportar(planillaId: string) {
    return this.http.descargar(`${RUTA_DEL_REPORTE}/${planillaId}/exportar`);
  }

  /** Sin `trabajadorId` salen los recibos de toda la planilla, uno por hoja. */
  recibosEnPdf(planillaId: string, trabajadorId?: string) {
    return this.http.descargar(`/planilla/planillas/${planillaId}/recibos.pdf`, { trabajadorId });
  }

  /** Las constancias de liquidación de un finiquito: las de toda la planilla o solo la de una persona. */
  constanciasEnPdf(planillaId: string, trabajadorId?: string) {
    return this.http.descargar(`/planilla/planillas/${planillaId}/constancias.pdf`, { trabajadorId });
  }
}

export const apiReporteDePlanilla = new ApiReporteDePlanilla(clienteHttp);
