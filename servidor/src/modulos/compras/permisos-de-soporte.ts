import type { PermisosDeSoporte } from '../core/modulos-sistema/definicion-modulo.js';

/** Soporte puede ver los precios para ayudar; pedir, corregir, cerrar y anular es de la empresa. */
export const permisosDeSoporte: PermisosDeSoporte = {
  configura: { 'compras.ordenes': ['ver-precios'] },
  soloEmpresa: {
    'compras.ordenes': ['crear', 'editar', 'eliminar', 'enviar', 'cerrar', 'anular'],
    'compras.recepciones': ['crear', 'anular'],
    'compras.facturas': ['ligar', 'aceptar-diferencias'],
  },
};
