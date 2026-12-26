import { ChartNoAxesColumn } from 'lucide-vue-next';
import type { RouteRecordRaw } from 'vue-router';
import type { EntradaMenu } from '@/modulos/core/tipos';
import { VENTANAS_CULTIVOS } from './textos';

/** Una lista y una sola página que arma cualquiera de los catorce reportes según la dirección. */
export const RUTAS_DE_REPORTES: RouteRecordRaw[] = [
  {
    path: '/cultivos/reportes',
    name: 'cultivos.reportes',
    component: () => import('./paginas/ListaDeReportesDeCultivos.vue'),
    meta: { permiso: 'cultivos.reportes.ver', titulo: VENTANAS_CULTIVOS.reportes.titulo },
  },
  {
    path: '/cultivos/reportes/:clave',
    name: 'cultivos.reportes.ver',
    component: () => import('./paginas/VerReporteDeCultivos.vue'),
    props: true,
    meta: { permiso: 'cultivos.reportes.ver', titulo: VENTANAS_CULTIVOS.reportes.titulo },
  },
];

export const ENTRADAS_DE_REPORTES: EntradaMenu[] = [
  {
    titulo: VENTANAS_CULTIVOS.reportes.titulo,
    ruta: '/cultivos/reportes',
    icono: ChartNoAxesColumn,
    seccion: 'reportes',
    permiso: 'cultivos.reportes.ver',
  },
];
