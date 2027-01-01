import type { SeccionDeReporte, TotalDeReporte } from '../reporte.js';

/** Un pedazo del reporte; cada régimen arma el suyo. */
export interface Parte {
  secciones: SeccionDeReporte[];
  totales: TotalDeReporte[];
  notas: string[];
}
