import type { PermisosDeSoporte } from '../core/modulos-sistema/definicion-modulo.js';

/** Qué puede escribir soporte (el superacceso) en este módulo; lo demás le toca a la empresa. */
export const permisosDeSoporte: PermisosDeSoporte = {
  configura: {
    'caja-chica.fondos': ['ver-todos', 'asignar'],
  },
  soloEmpresa: {
    'caja-chica.fondos': ['crear', 'editar', 'cambiar-monto', 'cerrar', 'cerrar-con-documentos-por-resolver'],
    'caja-chica.comprobantes': ['crear', 'anular', 'resolver', 'sobre-el-tope', 'con-retencion'],
    'caja-chica.vales': ['crear', 'liquidar', 'anular'],
    'caja-chica.reposiciones': ['crear', 'anular'],
    'caja-chica.arqueos': ['crear', 'anular'],
  },
};
