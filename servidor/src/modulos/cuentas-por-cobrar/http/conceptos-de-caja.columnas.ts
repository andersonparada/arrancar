import type { Columna } from '../../core/intercambio/aplicacion/columnas.js';

/** Las columnas del Excel de los conceptos de caja: los mismos datos del formulario, en el mismo orden. */
export const columnasDeConceptosDeCaja = (): Columna[] => [
  { clave: 'nombre', titulo: 'Nombre', requerido: true, tipo: 'texto' },
  { clave: 'tipo', titulo: 'Tipo', requerido: true, tipo: 'lista', opciones: { ingreso: 'Ingreso', gasto: 'Gasto' } },
  { clave: 'activo', titulo: 'Activo', requerido: true, tipo: 'siNo' },
];
