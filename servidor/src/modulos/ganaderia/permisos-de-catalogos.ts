import type { DefinicionPermiso } from '../core/modulos-sistema/definicion-modulo.js';

/** Fierros, razas, productos sanitarios y establecimientos. */
export const permisosDeCatalogos: DefinicionPermiso[] = [
  { clave: 'ganaderia.fierros.ver', descripcion: 'Ver fierros' },
  { clave: 'ganaderia.fierros.crear', descripcion: 'Registrar fierros' },
  { clave: 'ganaderia.fierros.editar', descripcion: 'Editar, inactivar y reactivar fierros' },
  { clave: 'ganaderia.fierros.eliminar', descripcion: 'Eliminar fierros sin uso' },
  { clave: 'ganaderia.fierros.importar', descripcion: 'Importar fierros desde Excel' },
  { clave: 'ganaderia.fierros.exportar', descripcion: 'Exportar fierros a Excel' },
  { clave: 'ganaderia.razas.ver', descripcion: 'Ver razas' },
  { clave: 'ganaderia.razas.crear', descripcion: 'Registrar razas' },
  { clave: 'ganaderia.razas.editar', descripcion: 'Editar, inactivar y reactivar razas' },
  { clave: 'ganaderia.razas.eliminar', descripcion: 'Eliminar razas sin uso' },
  { clave: 'ganaderia.razas.importar', descripcion: 'Importar razas desde Excel' },
  { clave: 'ganaderia.razas.exportar', descripcion: 'Exportar razas a Excel' },
  { clave: 'ganaderia.productos-sanitarios.ver', descripcion: 'Ver productos sanitarios' },
  { clave: 'ganaderia.productos-sanitarios.crear', descripcion: 'Registrar productos sanitarios' },
  {
    clave: 'ganaderia.productos-sanitarios.editar',
    descripcion: 'Editar, inactivar y reactivar productos sanitarios',
  },
  { clave: 'ganaderia.productos-sanitarios.eliminar', descripcion: 'Eliminar productos sanitarios sin uso' },
  { clave: 'ganaderia.productos-sanitarios.importar', descripcion: 'Importar productos sanitarios desde Excel' },
  { clave: 'ganaderia.productos-sanitarios.exportar', descripcion: 'Exportar productos sanitarios a Excel' },
  { clave: 'ganaderia.establecimientos.ver', descripcion: 'Ver establecimientos' },
  { clave: 'ganaderia.establecimientos.crear', descripcion: 'Registrar establecimientos' },
  { clave: 'ganaderia.establecimientos.editar', descripcion: 'Editar establecimientos' },
  { clave: 'ganaderia.establecimientos.eliminar', descripcion: 'Eliminar establecimientos' },
  { clave: 'ganaderia.establecimientos.exportar', descripcion: 'Exportar establecimientos a Excel' },
];
