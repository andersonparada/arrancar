import type { Columna } from '../../core/intercambio/aplicacion/columnas.js';

/** Las columnas de solo lectura de las hojas del efectivo, por su tipo. */
type Tipo = 'texto' | 'entero' | 'decimal' | 'fecha' | 'siNo';
export const columnas = (tipo: Tipo, ...pares: [string, string][]): Columna[] =>
  pares.map(([clave, titulo]) => ({ clave, titulo, tipo, requerido: false }));
export const texto = (...pares: [string, string][]) => columnas('texto', ...pares);
export const dinero = (...pares: [string, string][]) => columnas('decimal', ...pares);
export const fecha = (...pares: [string, string][]) => columnas('fecha', ...pares);
export const siNo = (...pares: [string, string][]) => columnas('siNo', ...pares);
