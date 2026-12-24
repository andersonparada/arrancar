import type { PermisosDeSoporte } from '../core/modulos-sistema/definicion-modulo.js';

/** Qué puede escribir soporte (el superacceso) en este módulo; lo demás le toca a la empresa. */
export const permisosDeSoporte: PermisosDeSoporte = {
  configura: {
    empresas: ['crear', 'editar', 'importar'],
    'empresas.nit': ['corregir'],
    'empresas.carga-inicial': ['ver-cierres'],
    'empresas.tipos-de-localidad': ['crear', 'editar', 'eliminar', 'importar'],
    'empresas.localidades': ['ver-todas', 'crear', 'editar', 'eliminar', 'asignar', 'importar'],
    'empresas.departamentos': ['crear', 'editar', 'eliminar', 'importar'],
    'empresas.inmuebles': ['crear', 'editar', 'eliminar', 'importar'],
  },
  soloEmpresa: {
    'empresas.carga-inicial': ['cerrar', 'reabrir'],
  },
};
