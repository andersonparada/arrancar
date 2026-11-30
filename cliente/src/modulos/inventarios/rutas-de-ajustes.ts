import type { RouteRecordRaw } from 'vue-router';
import { VENTANAS_INVENTARIOS } from './textos';

/** Las rutas de los ajustes y de la salida especial. */
export const rutasDeAjustes: RouteRecordRaw[] = [
  {
    path: '/inventarios/movimientos/salida-especial',
    name: 'inventarios.movimientos.salida-especial',
    component: () => import('./paginas/FormularioDeSalidaEspecial.vue'),
    meta: { permiso: 'inventarios.salidas-especiales.crear', titulo: VENTANAS_INVENTARIOS.salidaEspecial.titulo },
  },
  {
    path: '/inventarios/ajustes',
    name: 'inventarios.ajustes',
    component: () => import('./paginas/ListaDeAjustes.vue'),
    meta: { permiso: 'inventarios.ajustes.ver', titulo: VENTANAS_INVENTARIOS.ajustes.titulo },
  },
  {
    path: '/inventarios/ajustes/nuevo',
    name: 'inventarios.ajustes.nuevo',
    component: () => import('./paginas/FormularioDeAjuste.vue'),
    meta: { permiso: 'inventarios.ajustes.crear', titulo: VENTANAS_INVENTARIOS.ajusteNuevo.titulo },
  },
  {
    path: '/inventarios/ajustes/:ajusteId',
    name: 'inventarios.ajustes.ficha',
    component: () => import('./paginas/FichaDeAjuste.vue'),
    props: true,
    meta: { permiso: 'inventarios.ajustes.ver', titulo: VENTANAS_INVENTARIOS.ajustes.titulo },
  },
];
