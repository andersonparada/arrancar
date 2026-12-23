import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

/** Cómo se muestra una columna: el dinero llega como texto con dos decimales, las fechas como `AAAA-MM-DD`. */
export type TipoDeColumnaDeReporte = 'texto' | 'entero' | 'dinero' | 'fecha';

export interface ColumnaDeReporte {
  clave: string;
  titulo: string;
  tipo: TipoDeColumnaDeReporte;
}

export type CeldaDeReporte = string | number | null;

/** Una celda por cada columna, por su clave. */
export type FilaDeReporte = Record<string, CeldaDeReporte>;

/** Una parte del reporte con sus propias columnas, que no se suma a los totales del reporte; puede traer su subtotal. */
export interface SeccionDeReporte {
  clave: string;
  titulo: string;
  columnas: ColumnaDeReporte[];
  filas: FilaDeReporte[];
  notas: string[];
  totales?: FilaDeReporte | null;
}

/** Un reporte de la sección Reportes de Planilla, tal como lo arma el servidor. */
export interface ReporteTabular {
  clave: string;
  titulo: string;
  empresa: { nombre: string; nit: string | null };
  desde: string;
  hasta: string;
  columnas: ColumnaDeReporte[];
  filas: FilaDeReporte[];
  /** La suma de las columnas de dinero que se suman; `null` si el reporte no suma nada. */
  totales: FilaDeReporte | null;
  secciones: SeccionDeReporte[];
  notas: string[];
}

export interface PeriodoDeReporte {
  /** Solo «Anticipos por pagar»: únicamente los que pasaron el plazo. */
  soloAtrasados?: boolean;
  desde: string;
  hasta: string;
}

/** Los reportes de Planilla por su clave (`/planilla/reportes/<clave>`) y su Excel. */
export class ApiReportesDePlanilla {
  constructor(private readonly http: ClienteHttp) {}

  obtener(clave: string, periodo: PeriodoDeReporte) {
    return this.http.obtener<ReporteTabular>(`/planilla/reportes/${clave}`, { ...periodo });
  }

  exportar(clave: string, periodo: PeriodoDeReporte) {
    return this.http.descargar(`/planilla/reportes/${clave}/exportar`, { ...periodo });
  }
}

export const apiReportesDePlanilla = new ApiReportesDePlanilla(clienteHttp);
