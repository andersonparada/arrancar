import type { DefinicionPermiso } from '../core/modulos-sistema/definicion-modulo.js';

/** Permisos de las cuadrillas y de sus jornadas (PL-CU, `diseno-planilla.md` §39.13). */
export const permisosDeCuadrillas: DefinicionPermiso[] = [
  { clave: 'planilla.cuadrillas.ver', descripcion: 'Ver las cuadrillas' },
  { clave: 'planilla.cuadrillas.crear', descripcion: 'Registrar cuadrillas' },
  { clave: 'planilla.cuadrillas.editar', descripcion: 'Editar, cerrar y reabrir cuadrillas' },
  { clave: 'planilla.cuadrillas.eliminar', descripcion: 'Eliminar cuadrillas sin jornadas' },
  { clave: 'planilla.cuadrillas.importar', descripcion: 'Importar cuadrillas desde Excel (también pide ver montos)' },
  { clave: 'planilla.cuadrillas.exportar', descripcion: 'Exportar cuadrillas a Excel (también pide ver montos)' },
  { clave: 'planilla.jornadas-de-cuadrilla.ver', descripcion: 'Ver las jornadas de las cuadrillas y sus repartos' },
  { clave: 'planilla.jornadas-de-cuadrilla.crear', descripcion: 'Anotar jornadas de cuadrilla' },
  { clave: 'planilla.jornadas-de-cuadrilla.anular', descripcion: 'Anular o corregir jornadas de cuadrilla' },
  {
    clave: 'planilla.jornadas-de-cuadrilla.repartir',
    descripcion: 'Repartir una jornada entre personas (para dar de alta a quien falte, además, registrar trabajadores)',
  },
];
