import type { PermisosDeSoporte } from '../core/modulos-sistema/definicion-modulo.js';

/** Qué puede escribir soporte (el superacceso) en este módulo; lo demás le toca a la empresa. */
export const permisosDeSoporte: PermisosDeSoporte = {
  configura: {
    'ganaderia.fierros': ['crear', 'editar', 'eliminar', 'importar'],
    'ganaderia.razas': ['crear', 'editar', 'eliminar', 'importar'],
    'ganaderia.productos-sanitarios': ['crear', 'editar', 'eliminar', 'importar'],
    'ganaderia.establecimientos': ['crear', 'editar', 'eliminar'],
    'ganaderia.potreros': ['editar'],
    'ganaderia.instalaciones': ['crear', 'editar', 'eliminar', 'importar'],
    'ganaderia.lotes': ['crear', 'eliminar', 'importar'],
  },
  soloEmpresa: {
    'ganaderia.animales': ['crear', 'editar', 'eliminar', 'importar'],
    'ganaderia.lotes': ['editar', 'anular'],
    'ganaderia.muertes': ['crear'],
    'ganaderia.registros-diarios': ['crear', 'anular'],
    'ganaderia.traslados': ['crear', 'anular'],
    'ganaderia.jornadas': ['crear', 'editar', 'eliminar'],
    'ganaderia.pesajes': ['crear', 'editar', 'eliminar'],
    'ganaderia.reproduccion': ['crear', 'eliminar', 'anular'],
    'ganaderia.sanidad': ['crear', 'anular', 'eliminar'],
    'ganaderia.retiros': ['forzar'],
    'ganaderia.leche': ['crear', 'editar', 'eliminar'],
    'ganaderia.periodos': ['cerrar', 'reabrir'],
    'ganaderia.compras': ['crear', 'editar', 'anular'],
    'ganaderia.ventas': ['crear', 'ligar', 'anular'],
    'ganaderia.bajas': ['crear', 'anular'],
    'ganaderia.suministros': ['crear', 'anular'],
    'ganaderia.conteos': ['crear', 'anular'],
  },
};
