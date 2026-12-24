import type { PermisosDeSoporte } from '../core/modulos-sistema/definicion-modulo.js';

/** Qué puede escribir soporte (el superacceso) en este módulo; lo demás le toca a la empresa. */
export const permisosDeSoporte: PermisosDeSoporte = {
  configura: {
    'libro-de-ventas.conceptos-de-ingreso': ['crear', 'editar', 'eliminar', 'importar'],
  },
  soloEmpresa: {
    'libro-de-ventas.documentos': [
      'crear',
      'anular',
      'reflejar-anulacion-sat',
      'liquidar-sin-dinero',
      'eliminar',
      'importar',
    ],
    'libro-de-ventas.dte-emitidos': ['descartar'],
    'libro-de-ventas.retenciones': ['crear', 'ajustar', 'anular', 'constancias'],
    'libro-de-ventas.libro': ['emitir'],
    'libro-de-ventas.isr-mensual': ['pagar'],
  },
};
