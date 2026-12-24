import type { DefinicionPermiso } from '../core/modulos-sistema/definicion-modulo.js';

/** Las labores de campo y las aplicaciones de insumos que se hacen en ellas. */
export const PERMISOS_DE_LABORES: readonly DefinicionPermiso[] = [
  { clave: 'cultivos.labores.ver', descripcion: 'Ver las labores de campo' },
  { clave: 'cultivos.labores.crear', descripcion: 'Registrar labores de campo con sus jornales' },
  { clave: 'cultivos.labores.anular', descripcion: 'Anular labores de campo' },
  {
    clave: 'cultivos.labores.cambiar-tarifa',
    descripcion: 'Fijar una tarifa de jornal distinta de la de la empresa al registrar una labor',
  },
  { clave: 'cultivos.aplicaciones.ver', descripcion: 'Ver las aplicaciones de insumos y su registro fitosanitario' },
  { clave: 'cultivos.aplicaciones.crear', descripcion: 'Registrar aplicaciones de insumos (salen de una bodega)' },
  {
    clave: 'cultivos.aplicaciones.anular',
    descripcion: 'Anular aplicaciones de insumos (los insumos vuelven a la bodega)',
  },
];
