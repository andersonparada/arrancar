import type { DefinicionPermiso } from '../core/modulos-sistema/definicion-modulo.js';

/** Los permisos de la política de costeo: ver, elegir (antes del primer movimiento) y cambiar con la SAT (INV-14). */
export const permisosDeMetodoDeCosteo: DefinicionPermiso[] = [
  { clave: 'inventarios.metodo-de-costeo.ver', descripcion: 'Ver la política de costeo del inventario' },
  {
    clave: 'inventarios.metodo-de-costeo.elegir',
    descripcion: 'Elegir el método de costeo antes del primer movimiento',
  },
  {
    clave: 'inventarios.metodo-de-costeo.cambiar',
    descripcion: 'Cambiar el método de costeo con la autorización de la SAT (rige desde el 1 de enero siguiente)',
  },
];
