import type { PermisosDeSoporte } from '../core/modulos-sistema/definicion-modulo.js';

/** Qué puede escribir soporte (el superacceso) en este módulo; lo demás le toca a la empresa. */
export const permisosDeSoporte: PermisosDeSoporte = {
  configura: {
    terceros: ['crear', 'editar', 'eliminar'],
    clientes: ['crear', 'editar', 'eliminar'],
    proveedores: ['crear', 'editar', 'eliminar'],
    'terceros.clientes': ['importar'],
    'terceros.proveedores': ['importar'],
    'terceros.categorias-de-proveedor': ['importar'],
  },
  soloEmpresa: {},
};
