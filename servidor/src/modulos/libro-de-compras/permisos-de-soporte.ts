import type { PermisosDeSoporte } from '../core/modulos-sistema/definicion-modulo.js';

/** Qué puede escribir soporte (el superacceso) en este módulo; lo demás le toca a la empresa. */
export const permisosDeSoporte: PermisosDeSoporte = {
  configura: {
    'libro-de-compras.conceptos-de-gasto': ['crear', 'editar', 'importar'],
    'libro-de-compras.combustibles': ['crear', 'editar', 'importar'],
    'libro-de-compras.vigencias-de-combustible': ['crear', 'editar', 'eliminar', 'importar'],
  },
  soloEmpresa: {
    'libro-de-compras.documentos': ['crear', 'anular', 'disputar', 'eliminar', 'importar', 'respaldar'],
    'libro-de-compras.dte-recibidos': ['descartar'],
    'libro-de-compras.retenciones': ['ajustar', 'constancias', 'enterar'],
    'libro-de-compras.libro': ['emitir'],
    'libro-de-compras.periodos': ['declarar', 'reabrir'],
    'libro-de-compras.pagos': ['aclarar', 'corregir'],
  },
};
