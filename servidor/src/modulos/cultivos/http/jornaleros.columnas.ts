import type { Columna } from '../../core/intercambio/aplicacion/columnas.js';

/** Las columnas del Excel de los jornaleros: los mismos datos del formulario, en el mismo orden. */
export const columnasDeJornaleros = (): Columna[] => [
  { clave: 'nombre', titulo: 'Nombre', requerido: true, tipo: 'texto' },
  { clave: 'dpi', titulo: 'Dpi', requerido: false, tipo: 'texto' },
  { clave: 'afiliadoIgss', titulo: 'Afiliado al IGSS', requerido: true, tipo: 'siNo' },
  { clave: 'numeroDeAfiliacion', titulo: 'Número de afiliación', requerido: false, tipo: 'texto' },
  { clave: 'activo', titulo: 'Activo', requerido: true, tipo: 'siNo' },
];
