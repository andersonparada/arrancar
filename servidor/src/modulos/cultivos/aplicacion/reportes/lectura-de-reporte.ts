import type { ColumnaDeReporte, FilaDeReporte, SeccionDeReporte } from '../dto/reporte.dto.js';

/** Una sección como la define el reporte: qué columnas suma (el armado calcula los totales) y sus subtotales. */
export interface SeccionLeida extends Omit<SeccionDeReporte, 'totales'> {
  sumar?: string[];
  /** Columnas cuyo total sale vacío porque alguna de sus celdas no se pudo calcular por alcance. */
  sinTotal?: string[];
}

/** Lo que un reporte lee: las filas y, además, las secciones y notas que dependen de lo que el usuario ve. */
export interface LecturaDeReporte {
  filas: FilaDeReporte[];
  /** Las columnas con los títulos que dependen de la empresa (la unidad de superficie); por omisión, las del reporte. */
  columnas?: ColumnaDeReporte[];
  /** Secciones aparte, que no se suman a los totales del reporte. */
  secciones?: SeccionLeida[];
  /** Columnas cuyo total sale vacío porque alguna de sus celdas no se pudo calcular. */
  sinTotal?: string[];
  /** Notas que se suman a las del reporte. */
  notas?: string[];
}
