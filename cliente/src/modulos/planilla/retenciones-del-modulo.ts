import { HandCoins } from 'lucide-vue-next';
import type { RouteRecordRaw } from 'vue-router';
import type { EntradaMenu } from '@/modulos/core/tipos';
import { VENTANAS_PLANILLA } from './textos';

/** Lo retenido para terceros: lo que falta entregar y la ficha de cada pago. */
export const RUTAS_DE_RETENCIONES: RouteRecordRaw[] = [
  {
    path: '/planilla/retenciones',
    name: 'planilla.retenciones',
    component: () => import('./paginas/RetencionesDeTerceros.vue'),
    meta: { permiso: 'planilla.retenciones.ver', titulo: VENTANAS_PLANILLA.retenciones.titulo },
  },
  {
    path: '/planilla/retenciones/pagos/:pagoId',
    name: 'planilla.retenciones.pago',
    component: () => import('./paginas/FichaDePagoDeRetencion.vue'),
    props: true,
    meta: { permiso: 'planilla.retenciones.ver', titulo: 'Pago de lo retenido' },
  },
];

export const ENTRADAS_DE_RETENCIONES: EntradaMenu[] = [
  {
    titulo: VENTANAS_PLANILLA.retenciones.titulo,
    ruta: '/planilla/retenciones',
    icono: HandCoins,
    seccion: 'operacion',
    permiso: 'planilla.retenciones.ver',
  },
];
