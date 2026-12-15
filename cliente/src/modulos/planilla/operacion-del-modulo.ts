import { ClipboardCheck, Receipt } from 'lucide-vue-next';
import type { RouteRecordRaw } from 'vue-router';
import type { EntradaMenu } from '@/modulos/core/tipos';
import { VENTANAS_PLANILLA } from './textos';

/** Las pantallas de operación: planillas, captura de novedades y asistencia de la cuadrilla (celular). */
export const RUTAS_DE_OPERACION: RouteRecordRaw[] = [
  {
    path: '/planilla/planillas',
    name: 'planilla.planillas',
    component: () => import('./paginas/ListaDePlanillas.vue'),
    meta: { permiso: 'planilla.planillas.ver', titulo: VENTANAS_PLANILLA.planillas.titulo },
  },
  {
    path: '/planilla/planillas/:planillaId',
    name: 'planilla.planillas.ficha',
    component: () => import('./paginas/FichaDePlanilla.vue'),
    props: true,
    meta: { permiso: 'planilla.planillas.ver', titulo: VENTANAS_PLANILLA.planillas.titulo },
  },
  {
    path: '/planilla/planillas/:planillaId/novedades',
    name: 'planilla.planillas.novedades',
    component: () => import('./paginas/CapturaDeNovedades.vue'),
    props: true,
    meta: { permiso: 'planilla.planillas.calcular', titulo: VENTANAS_PLANILLA.capturaDeNovedades.titulo },
  },
  {
    path: '/planilla/asistencia',
    name: 'planilla.asistencia',
    component: () => import('./paginas/AsistenciaDeLaCuadrilla.vue'),
    meta: { permiso: 'planilla.novedades.crear', titulo: VENTANAS_PLANILLA.asistenciaDeCuadrilla.titulo },
  },
];

export const ENTRADAS_DE_OPERACION: EntradaMenu[] = [
  {
    titulo: VENTANAS_PLANILLA.planillas.titulo,
    ruta: '/planilla/planillas',
    icono: Receipt,
    seccion: 'operacion',
    permiso: 'planilla.planillas.ver',
  },
  {
    titulo: VENTANAS_PLANILLA.asistenciaDeCuadrilla.titulo,
    ruta: '/planilla/asistencia',
    icono: ClipboardCheck,
    seccion: 'operacion',
    permiso: 'planilla.novedades.crear',
  },
];
