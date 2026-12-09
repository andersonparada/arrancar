import type { Columna } from '../../core/intercambio/aplicacion/columnas.js';

/** Las columnas del Excel de los rubros: los mismos datos del formulario, en el mismo orden. */
export const columnasDeRubros = (): Columna[] => [
  { clave: 'nombre', titulo: 'Nombre', requerido: true, tipo: 'texto' },
  { clave: 'orden', titulo: 'Orden', requerido: true, tipo: 'entero' },
  { clave: 'activo', titulo: 'Activo', requerido: true, tipo: 'siNo' },
];
