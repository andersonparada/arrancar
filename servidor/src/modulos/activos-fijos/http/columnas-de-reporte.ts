import type { Columna } from '../../core/intercambio/aplicacion/columnas.js';

/** Una fila de un Excel de reporte: cada columna lee su valor por su clave (texto, número, booleano o nada). */
export type FilaPlana = object;

/** Cómo se exporta un reporte: su hoja, su archivo, sus columnas y cómo aplanar sus datos en filas. */
export interface ExcelDeReporte<Datos> {
  nombre: string;
  archivo: string;
  columnas: Columna[];
  filas(datos: Datos): FilaPlana[];
}

/** Constructores de las columnas de los Excel de reporte: nada se importa, así que ninguna es obligatoria. */
export const dinero = (clave: string, titulo: string): Columna => ({
  clave,
  titulo,
  requerido: false,
  tipo: 'decimal',
});
export const texto = (clave: string, titulo: string): Columna => ({ clave, titulo, requerido: false, tipo: 'texto' });
export const fecha = (clave: string, titulo: string): Columna => ({ clave, titulo, requerido: false, tipo: 'fecha' });
export const entero = (clave: string, titulo: string): Columna => ({ clave, titulo, requerido: false, tipo: 'entero' });
export const siNo = (clave: string, titulo: string): Columna => ({ clave, titulo, requerido: false, tipo: 'siNo' });
