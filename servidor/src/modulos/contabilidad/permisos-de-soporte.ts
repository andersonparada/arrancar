import type { PermisosDeSoporte } from '../core/modulos-sistema/definicion-modulo.js';

/** Qué puede escribir soporte (el superacceso) en este módulo; lo demás le toca a la empresa. */
export const permisosDeSoporte: PermisosDeSoporte = {
  configura: {
    'contabilidad.cuentas': ['crear', 'editar', 'eliminar', 'importar'],
    'contabilidad.enlaces': ['editar', 'importar'],
    'contabilidad.hechos': ['reprocesar'],
  },
  soloEmpresa: {
    'contabilidad.inicio': ['editar', 'importar'],
    'contabilidad.partidas': [
      'crear',
      'contabilizar',
      'aprobar',
      'aprobar-propias',
      'anular',
      'reversar',
      'en-cuentas-de-control',
    ],
    'contabilidad.hechos': ['resolver'],
    'contabilidad.periodos': ['cerrar', 'reabrir'],
    'contabilidad.ejercicios': ['cerrar', 'reabrir'],
    'contabilidad.impresiones': ['imprimir', 'anular'],
  },
};
