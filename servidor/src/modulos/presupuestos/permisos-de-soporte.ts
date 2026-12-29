import type { PermisosDeSoporte } from '../core/modulos-sistema/definicion-modulo.js';

/** Soporte deja listo el catálogo de rubros; cuánto se presupuesta y qué se aprueba lo decide la empresa. */
export const permisosDeSoporte: PermisosDeSoporte = {
  configura: { 'presupuestos.rubros': ['crear', 'editar', 'importar'] },
  soloEmpresa: {
    'presupuestos.presupuestos': ['crear', 'editar', 'eliminar', 'aprobar', 'importar'],
    'presupuestos.dinero': ['editar'],
  },
};
