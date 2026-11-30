import type { DefinicionPermiso } from '../core/modulos-sistema/definicion-modulo.js';

/** Los permisos de los reportes (§13): verlos y llevarlos a Excel; los montos piden además `inventarios.costos.ver`. */
export const permisosDeReportes: DefinicionPermiso[] = [
  {
    clave: 'inventarios.reportes.ver',
    descripcion:
      'Ver los reportes del inventario (kardex, existencias valuadas, vencimientos, rotación, consumos, ajustes, cuadre, semestral y libro)',
  },
  {
    clave: 'inventarios.reportes.exportar',
    descripcion: 'Llevar los reportes del inventario a Excel',
  },
];
