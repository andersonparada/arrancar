import type { FilaDeReporte, SeccionDeReporte } from '../dto/reporte.dto.js';

/** Lo que un reporte lee: las filas y, además, las secciones y notas que dependen de lo que el usuario ve. */
export interface LecturaDeReporte {
  filas: FilaDeReporte[];
  /** Secciones aparte, que no se suman a los totales del reporte. */
  secciones?: SeccionDeReporte[];
  /** Notas que se suman a las del reporte. */
  notas?: string[];
}
