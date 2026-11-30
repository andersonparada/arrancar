import { CalendarCheck } from 'lucide-vue-next';
import type { RouteRecordRaw } from 'vue-router';
import type { EntradaMenu } from '@/modulos/core/tipos';
import { VENTANAS_INVENTARIOS } from './textos';

const PERMISO_DE_VER = 'inventarios.cierres.ver';

/** El cierre mensual del inventario y las existencias de un mes cerrado. */
export const rutasDeCierres: RouteRecordRaw[] = [
  {
    path: '/inventarios/cierres',
    name: 'inventarios.cierres',
    component: () => import('./paginas/CierreDeInventario.vue'),
    meta: { permiso: PERMISO_DE_VER, titulo: VENTANAS_INVENTARIOS.cierres.titulo },
  },
  {
    path: '/inventarios/cierres/:periodo',
    name: 'inventarios.cierres.existencias',
    component: () => import('./paginas/ExistenciasAlCierre.vue'),
    props: true,
    meta: { permiso: PERMISO_DE_VER, titulo: VENTANAS_INVENTARIOS.cierres.titulo },
  },
];

export const entradasDeCierres: EntradaMenu[] = [
  {
    titulo: VENTANAS_INVENTARIOS.cierres.titulo,
    ruta: '/inventarios/cierres',
    icono: CalendarCheck,
    seccion: 'operacion',
    permiso: PERMISO_DE_VER,
  },
];
