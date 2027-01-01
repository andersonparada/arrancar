export const REPORTES_DE_COMPRAS = ['ordenes', 'sin-factura', 'diferencias', 'sin-orden'] as const;
export type ClaveDeReporte = (typeof REPORTES_DE_COMPRAS)[number];

import type { CeldaDeReporte, ColumnaDeReporte, CualesOrdenes } from '../../dominio/reportes/reporte.js';

export { CUALES_ORDENES } from '../../dominio/reportes/reporte.js';
export type { CeldaDeReporte, ColumnaDeReporte, CualesOrdenes, TipoDeColumna } from '../../dominio/reportes/reporte.js';

export interface ReporteDeCompras {
  titulo: string;
  /** «Del 1 al 31…», «Al 5 de marzo»: lo que se escogió. */
  periodo: { desde: string | null; hasta: string };
  columnas: ColumnaDeReporte[];
  filas: CeldaDeReporte[][];
  notas: string[];
}

export interface FiltroDeReporte {
  cuales: CualesOrdenes;
  desde: string | null;
  hasta: string | null;
}
