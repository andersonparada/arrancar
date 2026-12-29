import type { PermisosDeSoporte } from '../core/modulos-sistema/definicion-modulo.js';

/** Soporte deja listo el catálogo de rubros; lo demás le toca a la empresa. */
export const permisosDeSoporte: PermisosDeSoporte = {
  configura: { 'presupuestos.rubros': ['crear', 'editar', 'importar'] },
  soloEmpresa: {},
};
