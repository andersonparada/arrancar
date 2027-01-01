import { ChartColumn, ChefHat, CookingPot, NotebookText, RefreshCw, Scale, SquarePen } from 'lucide-vue-next';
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

const RUTAS_DE_CORRECCIONES: RouteRecordRaw[] = [
  {
    path: '/produccion/lotes/:ordenId/corregir-peso',
    name: 'produccion.correcciones.nueva',
    component: () => import('./paginas/CorregirPeso.vue'),
    props: true,
    meta: {
      permiso: 'produccion.correcciones-de-peso.crear',
      ademasPermisos: ['produccion.ordenes.ver'],
      titulo: VENTANAS_PRODUCCION.corregirPeso.titulo,
    },
  },
  {
    path: '/produccion/correcciones',
    name: 'produccion.correcciones',
    component: () => import('./paginas/ListaDeCorrecciones.vue'),
    meta: { permiso: 'produccion.correcciones-de-peso.ver', titulo: VENTANAS_PRODUCCION.correcciones.titulo },
  },
  {
    path: '/produccion/correcciones/:correccionId',
    name: 'produccion.correcciones.ficha',
    component: () => import('./paginas/FichaDeCorreccion.vue'),
    props: true,
    meta: { permiso: 'produccion.correcciones-de-peso.ver', titulo: VENTANAS_PRODUCCION.correcciones.titulo },
  },
];

const RUTAS_DE_COSTOS: RouteRecordRaw[] = [
  {
    path: '/produccion/costos',
    name: 'produccion.costos',
    component: () => import('./paginas/CostosPorPonerAlDia.vue'),
    meta: { permiso: 'produccion.costos.ver', titulo: VENTANAS_PRODUCCION.costos.titulo },
  },
];

const RUTAS_DE_REPORTES: RouteRecordRaw[] = [
  {
    path: '/produccion/reportes',
    name: 'produccion.reportes',
    component: () => import('./paginas/ListaDeReportes.vue'),
    meta: { permiso: 'produccion.reportes.ver', titulo: VENTANAS_PRODUCCION.reportes.titulo },
  },
  {
    path: '/produccion/reportes/:clave',
    name: 'produccion.reportes.ver',
    component: () => import('./paginas/VerReporte.vue'),
    props: true,
    meta: { permiso: 'produccion.reportes.ver', titulo: VENTANAS_PRODUCCION.reportes.titulo },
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
    ...RUTAS_DE_CORRECCIONES,
    ...RUTAS_DE_RECETAS,
    ...RUTAS_DE_COSTOS,
    ...RUTAS_DE_REPORTES,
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
          titulo: VENTANAS_PRODUCCION.correcciones.titulo,
          ruta: '/produccion/correcciones',
          icono: Scale,
          seccion: 'operacion',
          permiso: 'produccion.correcciones-de-peso.ver',
        },
        {
          titulo: VENTANAS_PRODUCCION.costos.titulo,
          ruta: '/produccion/costos',
          icono: RefreshCw,
          seccion: 'operacion',
          permiso: 'produccion.costos.ver',
        },
        {
          titulo: VENTANAS_PRODUCCION.recetas.titulo,
          ruta: '/produccion/recetas',
          icono: ChefHat,
          seccion: 'administracion',
          permiso: 'produccion.recetas.ver',
        },
        {
          titulo: VENTANAS_PRODUCCION.reportes.titulo,
          ruta: '/produccion/reportes',
          icono: ChartColumn,
          seccion: 'reportes',
          permiso: 'produccion.reportes.ver',
        },
        // generador: menu
      ],
    },
  ],
};
