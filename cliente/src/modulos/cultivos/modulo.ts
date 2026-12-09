import { FlaskConical, Hammer, HardHat, ListTree, Split, Sprout } from 'lucide-vue-next';
import type { DefinicionModuloCliente } from '@/modulos/core/tipos';
import { NOMBRE_CULTIVOS, VENTANAS_CULTIVOS } from './textos';
// generador: importaciones

/** Rutas y menú del módulo Cultivos. Un grupo sin opciones no se muestra. */
export const moduloCultivos: DefinicionModuloCliente = {
  clave: 'cultivos',
  rutas: [
    {
      path: '/cultivos/cultivos',
      name: 'cultivos.cultivos',
      component: () => import('./paginas/ListaDeCultivos.vue'),
      meta: { permiso: 'cultivos.cultivos.ver', titulo: VENTANAS_CULTIVOS.cultivos.titulo },
    },
    {
      path: '/cultivos/cultivos/:cultivoId',
      name: 'cultivos.cultivos.ficha',
      component: () => import('./paginas/FichaDeCultivo.vue'),
      props: true,
      meta: { permiso: 'cultivos.cultivos.ver', titulo: VENTANAS_CULTIVOS.cultivos.titulo },
    },
    {
      path: '/cultivos/destinos',
      name: 'cultivos.destinos',
      component: () => import('./paginas/ListaDeDestinos.vue'),
      meta: { permiso: 'cultivos.cultivos.ver', titulo: VENTANAS_CULTIVOS.destinos.titulo },
    },
    {
      path: '/cultivos/rubros',
      name: 'cultivos.rubros',
      component: () => import('./paginas/ListaDeRubros.vue'),
      meta: { permiso: 'cultivos.rubros.ver', titulo: VENTANAS_CULTIVOS.rubros.titulo },
    },
    {
      path: '/cultivos/tipos-de-labor',
      name: 'cultivos.tipos-de-labor',
      component: () => import('./paginas/ListaDeTiposDeLabor.vue'),
      meta: { permiso: 'cultivos.tipos-de-labor.ver', titulo: VENTANAS_CULTIVOS.tiposDeLabor.titulo },
    },
    {
      path: '/cultivos/jornaleros',
      name: 'cultivos.jornaleros',
      component: () => import('./paginas/ListaDeJornaleros.vue'),
      meta: { permiso: 'cultivos.jornaleros.ver', titulo: VENTANAS_CULTIVOS.jornaleros.titulo },
    },
    {
      path: '/cultivos/datos-de-insumos',
      name: 'cultivos.datos-de-insumos',
      component: () => import('./paginas/ListaDeDatosDeInsumos.vue'),
      meta: { permiso: 'cultivos.datos-de-insumos.ver', titulo: VENTANAS_CULTIVOS.datosDeInsumos.titulo },
    },
    // generador: rutas
  ],
  menu: [
    {
      clave: 'cultivos',
      titulo: NOMBRE_CULTIVOS,
      icono: Sprout,
      entradas: [
        {
          titulo: VENTANAS_CULTIVOS.cultivos.titulo,
          ruta: '/cultivos/cultivos',
          icono: Sprout,
          seccion: 'administracion',
          permiso: 'cultivos.cultivos.ver',
        },
        {
          titulo: VENTANAS_CULTIVOS.destinos.titulo,
          ruta: '/cultivos/destinos',
          icono: Split,
          seccion: 'administracion',
          permiso: 'cultivos.cultivos.ver',
        },
        {
          titulo: VENTANAS_CULTIVOS.rubros.titulo,
          ruta: '/cultivos/rubros',
          icono: ListTree,
          seccion: 'administracion',
          permiso: 'cultivos.rubros.ver',
        },
        {
          titulo: VENTANAS_CULTIVOS.tiposDeLabor.titulo,
          ruta: '/cultivos/tipos-de-labor',
          icono: Hammer,
          seccion: 'administracion',
          permiso: 'cultivos.tipos-de-labor.ver',
        },
        {
          titulo: VENTANAS_CULTIVOS.jornaleros.titulo,
          ruta: '/cultivos/jornaleros',
          icono: HardHat,
          seccion: 'administracion',
          permiso: 'cultivos.jornaleros.ver',
        },
        {
          titulo: VENTANAS_CULTIVOS.datosDeInsumos.titulo,
          ruta: '/cultivos/datos-de-insumos',
          icono: FlaskConical,
          seccion: 'administracion',
          permiso: 'cultivos.datos-de-insumos.ver',
        },
        // generador: menu
      ],
    },
  ],
};
