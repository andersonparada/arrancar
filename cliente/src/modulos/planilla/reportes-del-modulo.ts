import { ChartNoAxesColumn, FileSpreadsheet } from 'lucide-vue-next';
import type { RouteRecordRaw } from 'vue-router';
import type { EntradaMenu } from '@/modulos/core/tipos';
import { VENTANAS_PLANILLA } from './textos';

/** El reporte es todo dinero: además de ver planillas pide estos dos. */
const PERMISOS_DEL_REPORTE_DEL_PERIODO = ['planilla.montos.ver', 'planilla.reportes.ver'];

/**
 * Los reportes de Planilla: una lista y una sola página que arma cualquiera de los quince según la dirección
 * (`/planilla/reportes/:clave`). «Planilla del período» tiene su propia ruta, más específica, y gana a esta.
 */
export const RUTAS_DE_REPORTES: RouteRecordRaw[] = [
  {
    path: '/planilla/reportes/planilla-del-periodo',
    name: 'planilla.reporte-planilla-del-periodo',
    component: () => import('./paginas/ReporteDePlanillaDelPeriodo.vue'),
    meta: {
      permiso: 'planilla.planillas.ver',
      ademasPermisos: PERMISOS_DEL_REPORTE_DEL_PERIODO,
      titulo: VENTANAS_PLANILLA.reporteDePlanilla.titulo,
    },
  },
  {
    path: '/planilla/reportes',
    name: 'planilla.reportes',
    component: () => import('./paginas/ListaDeReportesDePlanilla.vue'),
    meta: { permiso: 'planilla.reportes.ver', titulo: VENTANAS_PLANILLA.reportes.titulo },
  },
  {
    path: '/planilla/reportes/:clave',
    name: 'planilla.reportes.ver',
    component: () => import('./paginas/VerReporteDePlanilla.vue'),
    props: true,
    meta: { permiso: 'planilla.reportes.ver', titulo: VENTANAS_PLANILLA.reportes.titulo },
  },
];

export const ENTRADAS_DE_REPORTES: EntradaMenu[] = [
  {
    titulo: VENTANAS_PLANILLA.reporteDePlanilla.titulo,
    ruta: '/planilla/reportes/planilla-del-periodo',
    icono: FileSpreadsheet,
    seccion: 'reportes',
    permiso: 'planilla.planillas.ver',
    ademasPermisos: PERMISOS_DEL_REPORTE_DEL_PERIODO,
  },
  {
    titulo: VENTANAS_PLANILLA.reportes.titulo,
    ruta: '/planilla/reportes',
    icono: ChartNoAxesColumn,
    seccion: 'reportes',
    permiso: 'planilla.reportes.ver',
  },
];
