import type { Columna, OpcionDeReferencia } from '../../core/intercambio/aplicacion/columnas.js';

/** Las columnas del Excel de variedades: el cultivo por su nombre y los datos de la variedad. */
export const columnasDeVariedades = (cultivos: () => Promise<OpcionDeReferencia[]>): Columna[] => [
  {
    clave: 'cultivoId',
    titulo: 'Cultivo',
    requerido: true,
    tipo: 'referencia',
    campoDeNombre: 'cultivoNombre',
    opciones: cultivos,
  },
  { clave: 'nombre', titulo: 'Nombre', requerido: true, tipo: 'texto' },
  { clave: 'activo', titulo: 'Activo', requerido: true, tipo: 'siNo' },
];
