import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type { Periodo } from '@/modulos/core/utilidades/periodos-de-reporte';

/** El dinero y las cantidades llegan como texto y las fechas como `AAAA-MM-DD`. */
export type TipoDeColumna = 'texto' | 'entero' | 'dinero' | 'cantidad' | 'fecha';

export interface ColumnaDeReporte {
  clave: string;
  titulo: string;
  tipo: TipoDeColumna;
}

export type CeldaDeReporte = string | number | null;

/** Una celda por cada columna, por su clave. */
export type FilaDeReporte = Record<string, CeldaDeReporte>;

/** Cada fila de subtotal va después de la última fila con su mismo valor en la columna `por`. */
export interface SubtotalesDeSeccion {
  por: string;
  filas: FilaDeReporte[];
}

/** Una parte del reporte con sus propias columnas y totales, que no se suma a los de arriba. */
export interface SeccionDeReporte {
  clave: string;
  titulo: string;
  columnas: ColumnaDeReporte[];
  filas: FilaDeReporte[];
  notas: string[];
  totales: FilaDeReporte | null;
  rotuloDeTotales?: string;
  subtotales?: SubtotalesDeSeccion;
}

/** Lo que se pide: el período y, solo en la rentabilidad, un ciclo. */
export interface PedidoDeReporte extends Periodo {
  cicloId?: string;
}

/** Un reporte de la sección Reportes de Cultivos, tal como lo arma el servidor. */
export interface ReporteDeCultivos {
  clave: string;
  titulo: string;
  empresa: { nombre: string; nit: string | null };
  desde: string;
  hasta: string;
  /** Falta si el reporte es de todos los ciclos. */
  ciclo?: { id: string; nombre: string };
  columnas: ColumnaDeReporte[];
  filas: FilaDeReporte[];
  totales: FilaDeReporte | null;
  secciones: SeccionDeReporte[];
  notas: string[];
}

/** Los reportes de Cultivos por su clave (`/cultivos/reportes/<clave>`) y su Excel. */
export class ApiReportesDeCultivos {
  constructor(private readonly http: ClienteHttp) {}

  obtener(clave: string, pedido: PedidoDeReporte) {
    return this.http.obtener<ReporteDeCultivos>(`/cultivos/reportes/${clave}`, { ...pedido });
  }

  exportar(clave: string, pedido: PedidoDeReporte) {
    return this.http.descargar(`/cultivos/reportes/${clave}/exportar`, { ...pedido });
  }
}

export const apiReportesDeCultivos = new ApiReportesDeCultivos(clienteHttp);
