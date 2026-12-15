import type { DefinicionPermiso } from '../core/modulos-sistema/definicion-modulo.js';

/** Permisos de los reportes de Ganadería (GAN-11, `diseno-ganaderia.md` §11.1). */
export const permisosDeReportes: DefinicionPermiso[] = [
  {
    clave: 'ganaderia.reportes.ver',
    descripcion:
      'Ver los reportes de Ganadería (los precios de compras y ventas solo con el permiso de ver compras o ventas)',
  },
  { clave: 'ganaderia.reportes.exportar', descripcion: 'Exportar a Excel los reportes de Ganadería' },
];
