import type { Columna, OpcionDeReferencia } from '../../core/intercambio/aplicacion/columnas.js';

const REPETICIONES = { anual: 'Todos los años', unica: 'Solo una fecha' };

/** Las columnas del Excel de los asuetos de la empresa: la localidad (vacía: todas) por su nombre o código y los demás datos del formulario. */
export const columnasDeAsuetosDeEmpresa = (localidades: () => Promise<OpcionDeReferencia[]>): Columna[] => [
  {
    clave: 'localidadId',
    titulo: 'Localidad',
    requerido: false,
    tipo: 'referencia',
    campoDeNombre: 'localidadNombre',
    opciones: localidades,
  },
  { clave: 'nombre', titulo: 'Nombre', requerido: true, tipo: 'texto' },
  { clave: 'repeticion', titulo: 'Repetición', requerido: true, tipo: 'lista', opciones: REPETICIONES },
  { clave: 'mes', titulo: 'Mes', requerido: false, tipo: 'entero' },
  { clave: 'dia', titulo: 'Día', requerido: false, tipo: 'entero' },
  { clave: 'fecha', titulo: 'Fecha', requerido: false, tipo: 'fecha' },
  { clave: 'medioDia', titulo: 'Solo medio día', requerido: true, tipo: 'siNo' },
  { clave: 'activo', titulo: 'Activa', requerido: true, tipo: 'siNo' },
];
