import type { DefinicionPermiso } from '../core/modulos-sistema/definicion-modulo.js';

/** Los permisos del deterioro a valor neto realizable (INV-12). */
export const permisosDeDeterioros: DefinicionPermiso[] = [
  { clave: 'inventarios.deterioros.ver', descripcion: 'Ver los deterioros a valor neto realizable y sus reversiones' },
  {
    clave: 'inventarios.deterioros.crear',
    descripcion: 'Registrar al cierre del mes el deterioro de un artículo a valor neto realizable o su reversión',
  },
  { clave: 'inventarios.deterioros.anular', descripcion: 'Anular deterioros y reversiones de un mes abierto' },
];
