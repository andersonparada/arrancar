import { Lock } from 'lucide-vue-next';
import type { RouteRecordRaw } from 'vue-router';
import type { EntradaMenu } from '@/modulos/core/tipos';
import { VENTANAS_GANADERIA } from './textos';

/** Ruta y menú del cierre de Ganadería. */
export const RUTAS_DE_CIERRE: RouteRecordRaw[] = [
  {
    path: '/ganaderia/cierre',
    name: 'ganaderia.cierre',
    component: () => import('./paginas/CierreDeGanaderia.vue'),
    meta: { permiso: 'ganaderia.periodos.ver', titulo: VENTANAS_GANADERIA.cierre.titulo },
  },
];

export const ENTRADAS_DE_CIERRE: EntradaMenu[] = [
  {
    titulo: VENTANAS_GANADERIA.cierre.titulo,
    ruta: '/ganaderia/cierre',
    icono: Lock,
    seccion: 'administracion',
    permiso: 'ganaderia.periodos.ver',
  },
];
