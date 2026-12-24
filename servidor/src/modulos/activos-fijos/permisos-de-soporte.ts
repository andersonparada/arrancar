import type { PermisosDeSoporte } from '../core/modulos-sistema/definicion-modulo.js';

/** Qué puede escribir soporte (el superacceso) en este módulo; lo demás le toca a la empresa. */
export const permisosDeSoporte: PermisosDeSoporte = {
  configura: {
    'activos-fijos.clases': ['crear', 'editar', 'eliminar', 'importar'],
    'activos-fijos.saldos-iniciales': ['crear', 'editar', 'eliminar', 'importar'],
  },
  soloEmpresa: {
    'activos-fijos.activos': ['crear', 'editar', 'poner-en-uso', 'eliminar', 'revisar-estimacion'],
    'activos-fijos.bandeja': ['descartar'],
    'activos-fijos.costos': ['crear', 'anular', 'reclasificar'],
    'activos-fijos.depreciacion': ['cerrar', 'reabrir'],
    'activos-fijos.mejoras': ['crear', 'anular'],
    'activos-fijos.traslados': ['crear', 'anular'],
    'activos-fijos.bajas': ['crear', 'anular', 'costo-fiscal-manual'],
    'activos-fijos.divisiones': ['crear', 'anular'],
    'activos-fijos.inventarios': ['crear', 'contar', 'cerrar', 'anular'],
  },
};
