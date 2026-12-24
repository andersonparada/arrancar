import type { PermisosDeSoporte } from '../core/modulos-sistema/definicion-modulo.js';

/** Qué puede escribir soporte (el superacceso) en este módulo; lo demás le toca a la empresa. */
export const permisosDeSoporte: PermisosDeSoporte = {
  configura: {
    'bancos.bancos': ['crear', 'editar', 'importar'],
    'bancos.cuentas-bancarias': ['crear', 'importar'],
    'bancos.saldos-iniciales': ['crear', 'editar', 'eliminar', 'importar'],
    'bancos.chequeras': ['crear', 'importar'],
    'bancos.conceptos': ['crear', 'editar', 'eliminar', 'importar'],
    'bancos.formatos-de-cheque': ['crear', 'editar', 'eliminar'],
  },
  soloEmpresa: {
    'bancos.cuentas-bancarias': ['editar'],
    'bancos.notas': ['crear', 'editar', 'anular', 'eliminar'],
    'bancos.transferencias': ['crear', 'anular', 'eliminar'],
    'bancos.saldos-iniciales': ['anular'],
    'bancos.chequeras': ['editar'],
    'bancos.cheques': ['emitir', 'anular', 'reclasificar', 'blanquear', 'imprimir', 'reimprimir'],
    'bancos.cheques-caducos': ['anular'],
    'bancos.conciliaciones': ['conciliar', 'autorizar', 'eliminar'],
    'bancos.solicitudes': ['aprobar', 'registrar-referencia'],
  },
};
