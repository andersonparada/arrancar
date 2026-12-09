import type { Columna } from '../../core/intercambio/aplicacion/columnas.js';

/** Las columnas del Excel de los fierros: los mismos datos del formulario, en el mismo orden. */
export const columnasDeFierros = (): Columna[] => [
  { clave: 'nombre', titulo: 'Nombre', requerido: true, tipo: 'texto' },
  { clave: 'numeroDeRegistro', titulo: 'Numero de registro', requerido: false, tipo: 'texto' },
  { clave: 'fechaDeRegistro', titulo: 'Fecha de registro', requerido: false, tipo: 'fecha' },
  { clave: 'registradoEn', titulo: 'Registrado en', requerido: false, tipo: 'texto' },
  { clave: 'titular', titulo: 'Titular', requerido: false, tipo: 'texto' },
  { clave: 'activo', titulo: 'Activo', requerido: true, tipo: 'siNo' },
];
