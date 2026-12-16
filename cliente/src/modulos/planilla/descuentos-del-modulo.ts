import { MinusCircle } from 'lucide-vue-next';
import type { RouteRecordRaw } from 'vue-router';
import type { EntradaMenu } from '@/modulos/core/tipos';
import { VENTANAS_PLANILLA } from './textos';

/** Los descuentos programados de la empresa (administración): embargos, anticipos, deudas y voluntarios. */
export const RUTAS_DE_DESCUENTOS: RouteRecordRaw[] = [
  {
    path: '/planilla/descuentos',
    name: 'planilla.descuentos',
    component: () => import('./paginas/ListaDeDescuentos.vue'),
    meta: { permiso: 'planilla.descuentos.ver', titulo: VENTANAS_PLANILLA.descuentos.titulo },
  },
];

export const ENTRADAS_DE_DESCUENTOS: EntradaMenu[] = [
  {
    titulo: VENTANAS_PLANILLA.descuentos.titulo,
    ruta: '/planilla/descuentos',
    icono: MinusCircle,
    seccion: 'administracion',
    permiso: 'planilla.descuentos.ver',
  },
];
