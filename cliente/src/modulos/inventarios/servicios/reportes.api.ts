import { clienteHttp, type ClienteHttp, type Consulta } from '@/modulos/core/servicios/cliente-http';

/** Cómo se muestra cada columna de un reporte. */
export type TipoDeColumnaDeReporte = 'texto' | 'fecha' | 'cantidad' | 'costo' | 'dinero' | 'entero';

export interface ColumnaDeReporte {
  clave: string;
  titulo: string;
  tipo: TipoDeColumnaDeReporte;
}

export type CeldaDeReporte = string | number | null;

/** Una fila de detalle o de totales; `grupo` la ubica en un bloque (clase de la SAT, causa, tipo…). */
export interface FilaDeReporte {
  grupo: string | null;
  esTotal: boolean;
  celdas: Record<string, CeldaDeReporte>;
}

/** Un reporte armado por el servidor. Sin `costos.ver`, las columnas de montos no vienen. */
export interface ReporteDeInventarios {
  clave: string;
  titulo: string;
  encabezado: Array<{ etiqueta: string; valor: string }>;
  avisos: string[];
  columnas: ColumnaDeReporte[];
  filas: FilaDeReporte[];
  /** Espacios para firmar al imprimir. */
  firmas: string[];
}

const RUTA = '/inventarios/reportes';

export class ApiReportes {
  constructor(private readonly http: ClienteHttp) {}

  ver(ruta: string, filtros: Consulta) {
    return this.http.obtener<ReporteDeInventarios>(`${RUTA}/${ruta}`, filtros);
  }

  /** El mismo reporte con los mismos filtros, en un Excel de una hoja. */
  exportar(ruta: string, filtros: Consulta) {
    return this.http.descargar(`${RUTA}/${ruta}/exportar`, filtros);
  }
}

export const apiReportes = new ApiReportes(clienteHttp);
