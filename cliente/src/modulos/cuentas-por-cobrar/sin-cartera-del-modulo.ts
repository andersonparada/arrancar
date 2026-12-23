import { Inbox } from 'lucide-vue-next';
import type { RouteRecordRaw } from 'vue-router';
import type { EntradaMenu } from '@/modulos/core/tipos';
import { VENTANA_SIN_CARTERA } from './textos-de-sin-cartera';

const PERMISO = 'cuentas-por-cobrar.documentos.ingresar-sin-auxiliar';
const CARTERA = 'cuentas-por-cobrar.funciones.cartera';
export const RUTA_SIN_CARTERA = { name: 'cuentas-por-cobrar.sin-cartera' };

/** La bandeja de lo que quedó sin cartera. */
export const RUTAS_DE_SIN_CARTERA: RouteRecordRaw[] = [
  {
    path: '/cuentas-por-cobrar/sin-cartera',
    name: RUTA_SIN_CARTERA.name,
    component: () => import('./paginas/PorCobrarSinCartera.vue'),
    meta: {
      permiso: PERMISO,
      requiereModulo: 'libro-de-ventas',
      requiereFuncion: CARTERA,
      titulo: VENTANA_SIN_CARTERA.titulo,
    },
  },
];

export const ENTRADAS_DE_SIN_CARTERA: EntradaMenu[] = [
  {
    titulo: VENTANA_SIN_CARTERA.titulo,
    ruta: '/cuentas-por-cobrar/sin-cartera',
    icono: Inbox,
    seccion: 'operacion',
    permiso: PERMISO,
    requiereModulo: 'libro-de-ventas',
    requiereFuncion: CARTERA,
  },
];
