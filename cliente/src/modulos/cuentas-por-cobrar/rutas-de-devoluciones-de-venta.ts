import type { RouteRecordRaw } from 'vue-router';
import { VENTANAS_CUENTAS_POR_COBRAR } from './textos';

/** Devolver mercadería de una venta y la constancia de cada devolución. */
export const RUTAS_DE_DEVOLUCIONES_DE_VENTA: RouteRecordRaw[] = [
  {
    path: '/ventas-y-cobros/ventas/:ventaId/devolver',
    name: 'cuentas-por-cobrar.venta.devolver',
    component: () => import('./paginas/DevolverVenta.vue'),
    props: ({ params }) => ({ ventaId: String(params.ventaId) }),
    meta: { permiso: 'cuentas-por-cobrar.ventas.devolver', titulo: VENTANAS_CUENTAS_POR_COBRAR.venta.devolver },
  },
  {
    path: '/ventas-y-cobros/devoluciones-de-venta/:devolucionId',
    name: 'cuentas-por-cobrar.devolucion-de-venta',
    component: () => import('./paginas/FichaDeDevolucionDeVenta.vue'),
    props: ({ params }) => ({ devolucionId: String(params.devolucionId) }),
    meta: { permiso: 'cuentas-por-cobrar.ventas.ver', titulo: VENTANAS_CUENTAS_POR_COBRAR.venta.devolucion },
  },
];
