import { Landmark, ShieldCheck } from 'lucide-vue-next';
import type { RouteRecordRaw } from 'vue-router';
import type { EntradaMenu } from '@/modulos/core/tipos';
import { VENTANAS_PLANILLA } from './textos';

/** La declaración mensual del IGSS y el ISR retenido que se paga a la SAT. */
export const RUTAS_DE_DECLARACIONES: RouteRecordRaw[] = [
  {
    path: '/planilla/declaraciones',
    name: 'planilla.declaraciones',
    component: () => import('./paginas/DeclaracionesDelIgss.vue'),
    meta: { permiso: 'planilla.declaraciones.ver', titulo: VENTANAS_PLANILLA.declaraciones.titulo },
  },
  {
    path: '/planilla/declaraciones/:declaracionId',
    name: 'planilla.declaraciones.ficha',
    component: () => import('./paginas/FichaDeDeclaracion.vue'),
    props: true,
    meta: { permiso: 'planilla.declaraciones.ver', titulo: VENTANAS_PLANILLA.declaraciones.titulo },
  },
  {
    path: '/planilla/isr-retenido',
    name: 'planilla.isr-retenido',
    component: () => import('./paginas/IsrRetenido.vue'),
    meta: { permiso: 'planilla.declaraciones.ver', titulo: VENTANAS_PLANILLA.isrRetenido.titulo },
  },
];

export const ENTRADAS_DE_DECLARACIONES: EntradaMenu[] = [
  {
    titulo: VENTANAS_PLANILLA.declaraciones.titulo,
    ruta: '/planilla/declaraciones',
    icono: ShieldCheck,
    seccion: 'operacion',
    permiso: 'planilla.declaraciones.ver',
  },
  {
    titulo: VENTANAS_PLANILLA.isrRetenido.titulo,
    ruta: '/planilla/isr-retenido',
    icono: Landmark,
    seccion: 'operacion',
    permiso: 'planilla.declaraciones.ver',
  },
];
