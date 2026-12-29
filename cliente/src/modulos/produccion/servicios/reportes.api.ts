import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type { Periodo } from '@/modulos/core/utilidades/periodos-de-reporte';

/** El dinero y las cantidades llegan como texto y las fechas como `AAAA-MM-DD`. */
export type TipoDeColumna = 'texto' | 'entero' | 'dinero' | 'cantidad' | 'porcentaje' | 'fecha' | 'mes';

export interface ColumnaDeReporte {
  clave: string;
  titulo: string;
  tipo: TipoDeColumna;
}

export type CeldaDeReporte = string | number | null;

/** Una celda por cada columna, por su clave. */
export type FilaDeReporte = Record<string, CeldaDeReporte>;

export interface TablaDeReporte {
  columnas: ColumnaDeReporte[];
  filas: FilaDeReporte[];
  totales: FilaDeReporte | null;
}

export interface SeccionDeReporte extends TablaDeReporte {
  clave: string;
  titulo: string;
}

export interface ReporteDeProduccion extends TablaDeReporte {
  clave: string;
  titulo: string;
  empresa: { nombre: string; nit: string | null };
  desde: string;
  hasta: string;
  secciones: SeccionDeReporte[];
  notas: string[];
}

/** Los reportes por su clave (`/produccion/reportes/<clave>`) y su Excel. */
export class ApiReportesDeProduccion {
  constructor(private readonly http: ClienteHttp) {}

  obtener(clave: string, periodo: Periodo) {
    return this.http.obtener<ReporteDeProduccion>(`/produccion/reportes/${clave}`, { ...periodo });
  }

  exportar(clave: string, periodo: Periodo) {
    return this.http.descargar(`/produccion/reportes/${clave}/exportar`, { ...periodo });
  }
}

export const apiReportesDeProduccion = new ApiReportesDeProduccion(clienteHttp);
