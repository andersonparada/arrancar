import { Ban } from 'lucide-vue-next';
import type { RouteRecordRaw } from 'vue-router';
import type { EntradaMenu } from '@/modulos/core/tipos';
import { VENTANAS_DE_CASTIGOS } from './textos-de-castigos';

const PERMISO_DE_VER = 'cuentas-por-cobrar.castigos.ver';

/** La lista y la ficha de los castigos. Leer no pide la función; el menú solo se muestra con la cartera encendida. */
export const rutasDeCastigos: RouteRecordRaw[] = [
  {
    path: '/cuentas-por-cobrar/castigos',
    name: 'cuentas-por-cobrar.castigos',
    component: () => import('./paginas/ListaDeCastigos.vue'),
    meta: { permiso: PERMISO_DE_VER, titulo: VENTANAS_DE_CASTIGOS.titulo },
  },
  {
    path: '/cuentas-por-cobrar/castigos/:id',
    name: 'cuentas-por-cobrar.castigos.ficha',
    component: () => import('./paginas/FichaDeCastigo.vue'),
    props: ({ params }) => ({ id: String(params.id) }),
    meta: { permiso: PERMISO_DE_VER, titulo: VENTANAS_DE_CASTIGOS.ficha },
  },
];

export const entradasDeCastigos: EntradaMenu[] = [
  {
    titulo: VENTANAS_DE_CASTIGOS.titulo,
    ruta: '/cuentas-por-cobrar/castigos',
    icono: Ban,
    seccion: 'operacion',
    permiso: PERMISO_DE_VER,
    requiereFuncion: 'cuentas-por-cobrar.funciones.cartera',
  },
];
