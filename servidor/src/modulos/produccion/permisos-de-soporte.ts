import type { PermisosDeSoporte } from '../core/modulos-sistema/definicion-modulo.js';

/** Qué puede escribir soporte (el superacceso) en este módulo; lo demás le toca a la empresa. */
export const permisosDeSoporte: PermisosDeSoporte = {
  configura: {
    'produccion.recetas': ['crear', 'editar', 'publicar', 'eliminar'],
  },
  // Anotar o anular un lote mueve existencias, y decidir qué entra al costo es de la empresa (soporte lo cambia en
  // Configuración, con su motivo).
  soloEmpresa: {
    'produccion.ordenes': ['crear', 'anular'],
    'produccion.costos': ['actualizar'],
    // Corregir un peso mueve existencias y costos.
    'produccion.correcciones-de-peso': ['crear', 'aprobar'],
  },
};
