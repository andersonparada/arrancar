import type { PermisosDeSoporte } from '../core/modulos-sistema/definicion-modulo.js';

/** Qué puede escribir soporte (el superacceso) en este módulo; lo demás le toca a la empresa. */
export const permisosDeSoporte: PermisosDeSoporte = {
  configura: {},
  soloEmpresa: {
    'cuentas-por-liquidar.anticipos': ['crear', 'anular', 'liquidar', 'con-vencidos'],
    'cuentas-por-liquidar.gastos': ['crear', 'anular', 'con-retencion'],
  },
};
