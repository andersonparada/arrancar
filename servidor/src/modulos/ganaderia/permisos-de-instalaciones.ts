import type { DefinicionPermiso } from '../core/modulos-sistema/definicion-modulo.js';

/** Galpones, corrales y demás instalaciones de las fincas. */
export const permisosDeInstalaciones: DefinicionPermiso[] = [
  { clave: 'ganaderia.instalaciones.ver', descripcion: 'Ver instalaciones' },
  { clave: 'ganaderia.instalaciones.crear', descripcion: 'Registrar instalaciones' },
  { clave: 'ganaderia.instalaciones.editar', descripcion: 'Editar, inactivar y reactivar instalaciones' },
  { clave: 'ganaderia.instalaciones.eliminar', descripcion: 'Eliminar instalaciones sin lotes' },
  { clave: 'ganaderia.instalaciones.importar', descripcion: 'Importar instalaciones desde Excel' },
  { clave: 'ganaderia.instalaciones.exportar', descripcion: 'Exportar instalaciones a Excel' },
];
