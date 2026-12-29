import { ChefHat, CookingPot, NotebookText, SquarePen } from 'lucide-vue-next';
import type { RouteRecordRaw } from 'vue-router';
import type { DefinicionModuloCliente } from '@/modulos/core/tipos';
import { NOMBRE_PRODUCCION, VENTANAS_PRODUCCION } from './textos';
// generador: importaciones

const RUTAS_DE_LOTES: RouteRecordRaw[] = [
  {
    path: '/produccion/hice-un-lote',
    name: 'produccion.lotes.nuevo',
    component: () => import('./paginas/HiceUnLote.vue'),
    meta: { permiso: 'produccion.ordenes.crear', titulo: VENTANAS_PRODUCCION.hiceUnLote.titulo },
  },
  {
    path: '/produccion/lotes',
    name: 'produccion.lotes',
    component: () => import('./paginas/ListaDeLotes.vue'),
    meta: { permiso: 'produccion.ordenes.ver', titulo: VENTANAS_PRODUCCION.lotes.titulo },
  },
  {
    path: '/produccion/lotes/:ordenId',
    name: 'produccion.lotes.ficha',
    component: () => import('./paginas/FichaDeLote.vue'),
    props: true,
    meta: { permiso: 'produccion.ordenes.ver', titulo: VENTANAS_PRODUCCION.lote.titulo },
  },
];

const RUTAS_DE_RECETAS: RouteRecordRaw[] = [
  {
    path: '/produccion/recetas',
    name: 'produccion.recetas',
    component: () => import('./paginas/ListaDeRecetas.vue'),
    meta: { permiso: 'produccion.recetas.ver', titulo: VENTANAS_PRODUCCION.recetas.titulo },
  },
  {
    path: '/produccion/recetas/nueva',
    name: 'produccion.recetas.nueva',
    component: () => import('./paginas/FormularioDeReceta.vue'),
    meta: { permiso: 'produccion.recetas.crear', titulo: VENTANAS_PRODUCCION.recetas.nuevo },
  },
  {
    path: '/produccion/recetas/:recetaId',
    name: 'produccion.recetas.ficha',
    component: () => import('./paginas/FichaDeReceta.vue'),
    props: true,
    meta: { permiso: 'produccion.recetas.ver', titulo: VENTANAS_PRODUCCION.recetas.titulo },
  },
  {
    path: '/produccion/recetas/:recetaId/editar',
    name: 'produccion.recetas.editar',
    component: () => import('./paginas/FormularioDeReceta.vue'),
    props: true,
    meta: { permiso: 'produccion.recetas.editar', titulo: VENTANAS_PRODUCCION.recetas.editar },
  },
];

/** Rutas y menú del módulo Recetas y producción. Un grupo sin opciones no se muestra. */
export const moduloProduccion: DefinicionModuloCliente = {
  clave: 'produccion',
  rutas: [
    ...RUTAS_DE_LOTES,
    ...RUTAS_DE_RECETAS,
    // generador: rutas
  ],
  menu: [
    {
      clave: 'produccion',
      titulo: NOMBRE_PRODUCCION,
      icono: CookingPot,
      ordenEnInicio: 450,
      entradas: [
        {
          titulo: VENTANAS_PRODUCCION.hiceUnLote.titulo,
          ruta: '/produccion/hice-un-lote',
          icono: SquarePen,
          seccion: 'operacion',
          permiso: 'produccion.ordenes.crear',
          destacada: 1,
        },
        {
          titulo: VENTANAS_PRODUCCION.lotes.titulo,
          ruta: '/produccion/lotes',
          icono: NotebookText,
          seccion: 'operacion',
          permiso: 'produccion.ordenes.ver',
          destacada: 2,
        },
        {
          titulo: VENTANAS_PRODUCCION.recetas.titulo,
          ruta: '/produccion/recetas',
          icono: ChefHat,
          seccion: 'administracion',
          permiso: 'produccion.recetas.ver',
        },
        // generador: menu
      ],
    },
  ],
};
