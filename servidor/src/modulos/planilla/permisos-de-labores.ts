import type { DefinicionPermiso } from '../core/modulos-sistema/definicion-modulo.js';

/** Permisos de las labores y sus precios (PL-DIA-3, `diseno-dia-de-la-cuadrilla.md` §12.3). Excel: PL-DIA-18. */
export const permisosDeLabores: DefinicionPermiso[] = [
  { clave: 'planilla.labores.ver', descripcion: 'Ver las labores y cómo se paga cada una' },
  { clave: 'planilla.labores.crear', descripcion: 'Registrar labores y formas de pago' },
  { clave: 'planilla.labores.editar', descripcion: 'Editar, inactivar y reactivar labores y formas de pago' },
  { clave: 'planilla.labores.eliminar', descripcion: 'Eliminar labores y formas de pago que nadie usó' },
  { clave: 'planilla.precios-de-labor.ver', descripcion: 'Ver los precios de las labores y su historial' },
  { clave: 'planilla.precios-de-labor.crear', descripcion: 'Poner precios a las labores' },
  { clave: 'planilla.precios-de-labor.anular', descripcion: 'Anular precios de labores que no se hayan usado' },
];
