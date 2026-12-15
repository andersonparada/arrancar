import type { Columna } from '../../core/intercambio/aplicacion/columnas.js';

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

/** Las filas de un reporte agrupadas por moneda (quetzales primero, luego las extranjeras por código); cada moneda conserva su orden. */
export function agruparPorMoneda<F extends { moneda: string | null }>(filas: readonly F[]): F[] {
  const clave = (moneda: string | null) => (moneda === null || moneda === 'GTQ' ? '' : moneda);
  return filas
    .map((fila, indice) => ({ fila, indice }))
    .sort((a, b) => clave(a.fila.moneda).localeCompare(clave(b.fila.moneda)) || a.indice - b.indice)
    .map(({ fila }) => fila);
}

export const seccion: Columna = { clave: 'seccion', titulo: 'Sección', requerido: true, tipo: 'texto' };
