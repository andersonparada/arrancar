import { Tags } from 'lucide-vue-next';
import type { RouteRecordRaw } from 'vue-router';
import type { EntradaMenu } from '@/modulos/core/tipos';
import { VENTANAS_PLANILLA } from './textos';

const labores = VENTANAS_PLANILLA.labores;

/** El catálogo de labores y sus precios (administración). */
export const RUTAS_DE_LABORES: RouteRecordRaw[] = [
  {
    path: '/planilla/labores',
    name: 'planilla.labores',
    component: () => import('./paginas/ListaDeLabores.vue'),
    meta: { permiso: 'planilla.labores.ver', titulo: labores.titulo },
  },
  {
    path: '/planilla/labores/:laborId',
    name: 'planilla.labores.ficha',
    component: () => import('./paginas/FichaDeLabor.vue'),
    props: true,
    meta: { permiso: 'planilla.labores.ver', titulo: labores.titulo },
  },
];

export const ENTRADAS_DE_LABORES: EntradaMenu[] = [
  {
    titulo: labores.titulo,
    ruta: '/planilla/labores',
    icono: Tags,
    seccion: 'administracion',
    permiso: 'planilla.labores.ver',
  },
];
