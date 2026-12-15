import type { RouteRecordRaw } from 'vue-router';
import { VENTANAS_PLANILLA } from './textos';

/**
 * Solo soporte y sin empresa activa: las cifras de la ley son de toda la instalación. Su entrada de menú vive en el
 * grupo Soporte del core, porque soporte no depende de los módulos contratados por una cuenta.
 */
export const RUTAS_DE_SOPORTE: RouteRecordRaw[] = [
  {
    path: '/plataforma/parametros-legales',
    name: 'plataforma-parametros-legales',
    component: () => import('./paginas/ParametrosLegalesSoporte.vue'),
    meta: { soloSuperacceso: true, requiereEmpresa: false, titulo: VENTANAS_PLANILLA.parametrosLegales.titulo },
  },
];
