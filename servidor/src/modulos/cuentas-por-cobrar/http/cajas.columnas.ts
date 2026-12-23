import type { Columna, OpcionDeReferencia } from '../../core/intercambio/aplicacion/columnas.js';

/**
 * Las columnas del Excel de las cajas: los mismos datos del formulario, en el mismo orden. La localidad y la bodega se
 * escriben por su nombre.
 */
export const columnasDeCajas = (opciones: {
  localidadId: () => Promise<OpcionDeReferencia[]>;
  bodegaId: () => Promise<OpcionDeReferencia[]>;
}): Columna[] => [
  { clave: 'nombre', titulo: 'Nombre', requerido: true, tipo: 'texto' },
  {
    clave: 'localidadId',
    titulo: 'Localidad',
    requerido: false,
    tipo: 'referencia',
    campoDeNombre: 'localidadNombre',
    opciones: opciones.localidadId,
  },
  {
    clave: 'bodegaId',
    titulo: 'Bodega',
    requiereModulo: 'inventarios',
    requerido: false,
    tipo: 'referencia',
    campoDeNombre: 'bodegaNombre',
    opciones: opciones.bodegaId,
  },
  { clave: 'activa', titulo: 'Activa', requerido: true, tipo: 'siNo' },
];
