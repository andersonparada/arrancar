import type { DefinicionPermiso } from '../core/modulos-sistema/definicion-modulo.js';

/** Los permisos de las autorizaciones del Libro de inventarios (INV-13): ver, registrar, editar y eliminar. */
export const permisosDeAutorizacionesDelLibro: DefinicionPermiso[] = [
  { clave: 'inventarios.autorizaciones-del-libro.ver', descripcion: 'Ver las autorizaciones del libro de inventarios' },
  {
    clave: 'inventarios.autorizaciones-del-libro.crear',
    descripcion: 'Registrar autorizaciones del libro de inventarios',
  },
  {
    clave: 'inventarios.autorizaciones-del-libro.editar',
    descripcion: 'Editar autorizaciones del libro de inventarios',
  },
  {
    clave: 'inventarios.autorizaciones-del-libro.eliminar',
    descripcion: 'Eliminar autorizaciones del libro de inventarios',
  },
];
