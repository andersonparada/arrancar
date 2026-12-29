import type { PermisosDeSoporte } from '../core/modulos-sistema/definicion-modulo.js';

/** Qué puede escribir soporte (el superacceso) en este módulo; lo demás le toca a la empresa. */
export const permisosDeSoporte: PermisosDeSoporte = {
  configura: {
    'parcelas.tipos-de-parcela': ['crear', 'editar', 'eliminar', 'importar'],
    'parcelas.parcelas': ['crear', 'editar', 'eliminar', 'importar'],
    'parcelas.mediciones': ['crear', 'anular'],
    'parcelas.dibujos': ['crear', 'anular'],
    'parcelas.usos': ['crear', 'eliminar', 'importar'],
  },
  soloEmpresa: {
    'parcelas.contratos': ['crear', 'editar', 'terminar', 'anular', 'eliminar', 'importar'],
    'parcelas.rentas': ['marcar'],
  },
};
