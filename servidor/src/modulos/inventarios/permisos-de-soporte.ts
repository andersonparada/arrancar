import type { PermisosDeSoporte } from '../core/modulos-sistema/definicion-modulo.js';

/** Qué puede escribir soporte (el superacceso) en este módulo; lo demás le toca a la empresa. */
export const permisosDeSoporte: PermisosDeSoporte = {
  configura: {
    'inventarios.unidades': ['crear', 'editar', 'importar', 'eliminar'],
    'inventarios.categorias': ['crear', 'editar', 'importar', 'eliminar'],
    'inventarios.articulos': ['crear', 'editar', 'importar', 'eliminar'],
    'inventarios.bodegas': ['ver-todas', 'crear', 'editar', 'eliminar', 'asignar', 'importar'],
    'inventarios.metodo-de-costeo': ['elegir'],
    'inventarios.saldos-iniciales': ['crear', 'editar', 'eliminar', 'importar'],
    'inventarios.autorizaciones-del-libro': ['crear', 'editar', 'eliminar'],
  },
  soloEmpresa: {
    'inventarios.metodo-de-costeo': ['cambiar'],
    'inventarios.entradas': ['crear', 'anular'],
    'inventarios.salidas': ['crear', 'anular'],
    'inventarios.recepciones': ['crear', 'anular', 'descartar'],
    'inventarios.costos-adicionales': ['crear', 'anular'],
    'inventarios.traslados': ['crear', 'recibir', 'anular'],
    'inventarios.cierres': ['cerrar', 'reabrir'],
    'inventarios.salidas-especiales': ['crear', 'editar', 'anular'],
    'inventarios.ajustes': ['crear', 'aprobar', 'anular', 'facturar'],
    'inventarios.conteos': ['crear', 'contar', 'cerrar', 'anular'],
    'inventarios.deterioros': ['crear', 'anular'],
    'inventarios.mermas': ['crear', 'anular'],
    'inventarios.devoluciones-de-obra': ['crear', 'anular'],
    'inventarios.entradas-por-facturar': ['crear', 'devolver', 'ligar', 'dar-de-baja'],
  },
};
