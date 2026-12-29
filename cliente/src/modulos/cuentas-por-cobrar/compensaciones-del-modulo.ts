import type { RouteRecordRaw } from 'vue-router';
import { VENTANAS_DE_COMPENSACIONES } from './textos-de-compensaciones';

/** Compensar lo que se debe con lo que nos deben. */
export const rutasDeCompensaciones: RouteRecordRaw[] = [
  {
    path: '/cuentas-por-cobrar/compensaciones/nueva',
    name: 'cuentas-por-cobrar.compensaciones.nueva',
    component: () => import('./paginas/NuevaCompensacion.vue'),
    meta: { permiso: 'cuentas-por-cobrar.compensaciones.crear', titulo: VENTANAS_DE_COMPENSACIONES.nueva },
  },
];
