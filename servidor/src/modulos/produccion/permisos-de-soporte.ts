import type { PermisosDeSoporte } from '../core/modulos-sistema/definicion-modulo.js';

/** Qué puede escribir soporte (el superacceso) en este módulo; lo demás le toca a la empresa. */
export const permisosDeSoporte: PermisosDeSoporte = {
  configura: {
    'produccion.recetas': ['crear', 'editar', 'publicar', 'eliminar'],
  },
  // Anotar o anular un lote mueve existencias: lo hace la empresa.
  soloEmpresa: { 'produccion.ordenes': ['crear', 'anular'] },
};
