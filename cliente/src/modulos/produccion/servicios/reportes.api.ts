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
  /** Las recetas con lotes en el período; solo en el de rendimiento. */
  recetas?: { id: string; nombre: string }[];
}

/** El período y, en el de rendimiento, la receta. */
export type FiltrosDeReporte = Periodo & { recetaId?: string };

/** Los reportes por su clave (`/produccion/reportes/<clave>`) y su Excel. */
export class ApiReportesDeProduccion {
  constructor(private readonly http: ClienteHttp) {}

  obtener(clave: string, filtros: FiltrosDeReporte) {
    return this.http.obtener<ReporteDeProduccion>(`/produccion/reportes/${clave}`, { ...filtros });
  }

  exportar(clave: string, filtros: FiltrosDeReporte) {
    return this.http.descargar(`/produccion/reportes/${clave}/exportar`, { ...filtros });
  }
}

export const apiReportesDeProduccion = new ApiReportesDeProduccion(clienteHttp);
