import type { DefinicionPermiso } from '../core/modulos-sistema/definicion-modulo.js';

/** Los permisos del inventario físico (INV-10): ver, abrir, contar, cerrar y anular. */
export const permisosDeConteos: DefinicionPermiso[] = [
  { clave: 'inventarios.conteos.ver', descripcion: 'Ver los conteos de inventario físico y sus actas' },
  {
    clave: 'inventarios.conteos.crear',
    descripcion: 'Abrir un inventario físico de una bodega (puede bloquear sus movimientos mientras se cuenta)',
  },
  { clave: 'inventarios.conteos.contar', descripcion: 'Anotar lo contado en un inventario físico en curso' },
  {
    clave: 'inventarios.conteos.cerrar',
    descripcion: 'Cerrar un inventario físico: las diferencias quedan en un ajuste por aprobar',
  },
  { clave: 'inventarios.conteos.anular', descripcion: 'Anular un inventario físico en curso' },
];
