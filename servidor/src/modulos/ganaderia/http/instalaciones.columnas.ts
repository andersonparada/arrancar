import type { Columna, OpcionDeReferencia } from '../../core/intercambio/aplicacion/columnas.js';
import type { TipoDeInstalacion } from '../dominio/instalacion.js';

const TIPOS: Readonly<Record<TipoDeInstalacion, string>> = {
  corral: 'Corral',
  galpon: 'Galpón',
  porqueriza: 'Porqueriza',
  maternidad: 'Maternidad (cerdas)',
  precebo: 'Destete o inicio (precebo)',
  aprisco: 'Aprisco',
  caballeriza: 'Caballeriza',
  establo: 'Establo',
  otro: 'Otro',
};

/** Las columnas del Excel de las instalaciones; la finca se escribe por su nombre o su código, entre las visibles. */
export const columnasDeInstalaciones = (fincas: () => Promise<OpcionDeReferencia[]>): Columna[] => [
  {
    clave: 'localidadId',
    titulo: 'Finca',
    requerido: true,
    tipo: 'referencia',
    campoDeNombre: 'localidadNombre',
    tambienPorCodigo: true,
    opciones: fincas,
  },
  { clave: 'nombre', titulo: 'Nombre', requerido: true, tipo: 'texto' },
  { clave: 'tipo', titulo: 'Tipo', requerido: true, tipo: 'lista', opciones: TIPOS },
  { clave: 'capacidad', titulo: 'Capacidad (cabezas)', requerido: false, tipo: 'entero' },
  { clave: 'activo', titulo: 'Activa', requerido: true, tipo: 'siNo' },
];
