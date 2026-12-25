import type { HojaDeReporte } from '../exportacion/hoja-de-reporte.js';

/** Escribe un reporte como archivo de Excel: el encabezado de la empresa, la tabla y las notas. */
export interface EscritorDeHoja {
  escribir(hoja: HojaDeReporte): Promise<Buffer>;
}
