import type { PermisosDeSoporte } from './modulos-sistema/definicion-modulo.js';

/** Qué puede escribir soporte (el superacceso) en este módulo; lo demás le toca a la empresa. */
export const permisosDeSoporte: PermisosDeSoporte = {
  configura: {
    usuarios: ['crear', 'editar', 'asignar-permisos'],
    roles: ['crear', 'editar', 'eliminar'],
    correos: ['cancelar', 'reintentar'],
    'correo.servidor': ['gestionar'],
    configuracion: ['gestionar'],
    'configuracion.feriados': ['crear', 'eliminar'],
    'configuracion.monedas': ['editar'],
    'configuracion.tipos-de-cambio': ['crear'],
  },
  soloEmpresa: {},
};
