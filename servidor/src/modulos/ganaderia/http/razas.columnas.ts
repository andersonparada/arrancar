import type { Columna } from '../../core/intercambio/aplicacion/columnas.js';

/** Las columnas del Excel de las razas: los mismos datos del formulario, en el mismo orden. */
export const columnasDeRazas = (): Columna[] => [
  { clave: 'nombre', titulo: 'Nombre', requerido: true, tipo: 'texto' },
  {
    clave: 'especie',
    titulo: 'Especie',
    requerido: true,
    tipo: 'lista',
    opciones: { bovino: 'Bovinos', bubalino: 'Búfalos' },
  },
  { clave: 'activo', titulo: 'Activo', requerido: true, tipo: 'siNo' },
];
