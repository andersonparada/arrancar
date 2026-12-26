import type { RouteRecordRaw } from 'vue-router';

/** Lo retenido para terceros: la ficha de cada pago. */
export const RUTAS_DE_RETENCIONES: RouteRecordRaw[] = [
  {
    path: '/planilla/retenciones/pagos/:pagoId',
    name: 'planilla.retenciones.pago',
    component: () => import('./paginas/FichaDePagoDeRetencion.vue'),
    props: true,
    meta: { permiso: 'planilla.retenciones.ver', titulo: 'Pago de lo retenido' },
  },
];
