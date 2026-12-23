import type { DefinicionPermiso } from '../core/modulos-sistema/definicion-modulo.js';

/** Los permisos de la devolución de una salida a obra de un activo fijo (U-7 de Multimoneda). */
export const permisosDeDevolucionesDeObra: DefinicionPermiso[] = [
  {
    clave: 'inventarios.devoluciones-de-obra.crear',
    requiereModulo: 'activos-fijos',
    descripcion: 'Devolver a la bodega mercadería que salió a una obra de activo fijo',
  },
  {
    clave: 'inventarios.devoluciones-de-obra.anular',
    requiereModulo: 'activos-fijos',
    descripcion: 'Anular devoluciones de obra',
  },
];
