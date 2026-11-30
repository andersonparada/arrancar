import type { Columna } from '../../core/intercambio/aplicacion/columnas.js';

/** Las columnas del Excel de los medios de pago: los mismos datos del formulario, en el mismo orden. */
export const columnasDeMediosDePago = (): Columna[] => [
  { clave: 'nombre', titulo: 'Nombre', requerido: true, tipo: 'texto' },
  { clave: 'esEfectivo', titulo: 'Es efectivo', requerido: true, tipo: 'siNo' },
  { clave: 'pideReferencia', titulo: 'Pide referencia', requerido: true, tipo: 'siNo' },
  { clave: 'activo', titulo: 'Activo', requerido: true, tipo: 'siNo' },
];
