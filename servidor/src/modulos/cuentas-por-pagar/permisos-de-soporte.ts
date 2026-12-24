import type { PermisosDeSoporte } from '../core/modulos-sistema/definicion-modulo.js';

/** Qué puede escribir soporte (el superacceso) en este módulo; lo demás le toca a la empresa. */
export const permisosDeSoporte: PermisosDeSoporte = {
  configura: {
    'cuentas-por-pagar.documentos': ['autorizar', 'autorizar-propios'],
    'cuentas-por-pagar.saldos-iniciales': ['crear', 'editar', 'eliminar', 'importar'],
    'cuentas-por-pagar.avisos-de-pago': ['configurar'],
    'cuentas-por-pagar.condiciones': ['importar'],
  },
  soloEmpresa: {
    'cuentas-por-pagar.documentos': ['registrar', 'anular', 'eliminar', 'aplicar-notas'],
    'cuentas-por-pagar.ajustes': ['crear', 'anular'],
    'cuentas-por-pagar.contrasenas': ['crear', 'editar', 'anular'],
    'cuentas-por-pagar.pagos': [
      'emitir',
      'pagar-con-tarjeta',
      'enviar-aviso',
      'reaplicar',
      'anular',
      'ligar-notas-de-debito',
      'ligar-cheques-de-apertura',
      'desligar-cheques-de-apertura',
      'aplicar-a-apertura',
      'pagar-en-efectivo',
      'efectivo-sin-bancarizar',
    ],
    'cuentas-por-pagar.cheques-de-apertura-anulados': ['decidir'],
    'cuentas-por-pagar.retiros': ['crear', 'liquidar', 'anular'],
    'cuentas-por-pagar.reintegros': ['crear', 'anular'],
  },
};
