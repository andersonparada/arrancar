import { VENTANAS_INVENTARIOS } from './textos';

/** Las rutas de Traslados: la lista (con lo que falta recibir), el formulario y la ficha, que es la boleta. */
export const RUTAS_DE_TRASLADOS = [
  {
    path: '/inventarios/traslados',
    name: 'inventarios.traslados',
    component: () => import('./paginas/ListaDeTraslados.vue'),
    meta: { permiso: 'inventarios.existencias.ver', titulo: VENTANAS_INVENTARIOS.traslados.titulo },
  },
  {
    path: '/inventarios/traslados/nuevo',
    name: 'inventarios.traslados.nuevo',
    component: () => import('./paginas/FormularioDeTraslado.vue'),
    meta: { permiso: 'inventarios.traslados.crear', titulo: VENTANAS_INVENTARIOS.traslado.titulo },
  },
  {
    path: '/inventarios/traslados/:documentoId',
    name: 'inventarios.traslados.ficha',
    component: () => import('./paginas/FichaDeTraslado.vue'),
    props: true,
    meta: { permiso: 'inventarios.existencias.ver', titulo: VENTANAS_INVENTARIOS.traslados.titulo },
  },
];
