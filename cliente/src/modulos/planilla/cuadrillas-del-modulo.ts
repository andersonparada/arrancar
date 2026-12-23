import { CalendarCheck, UsersRound } from 'lucide-vue-next';
import type { RouteRecordRaw } from 'vue-router';
import type { EntradaMenu } from '@/modulos/core/tipos';
import { VENTANAS_PLANILLA } from './textos';

const cuadrillas = VENTANAS_PLANILLA.cuadrillas;
const jornadas = VENTANAS_PLANILLA.jornadas;

/** El catálogo de cuadrillas (administración). */
const RUTAS_DEL_CATALOGO: RouteRecordRaw[] = [
  {
    path: '/planilla/cuadrillas',
    name: 'planilla.cuadrillas',
    component: () => import('./paginas/ListaDeCuadrillas.vue'),
    meta: { permiso: 'planilla.cuadrillas.ver', titulo: cuadrillas.titulo },
  },
  {
    path: '/planilla/cuadrillas/nueva',
    name: 'planilla.cuadrillas.nueva',
    component: () => import('./paginas/FormularioDeCuadrilla.vue'),
    meta: { permiso: 'planilla.cuadrillas.crear', titulo: cuadrillas.nueva },
  },
  {
    path: '/planilla/cuadrillas/:cuadrillaId',
    name: 'planilla.cuadrillas.ficha',
    component: () => import('./paginas/FichaDeCuadrilla.vue'),
    props: true,
    meta: { permiso: 'planilla.cuadrillas.ver', titulo: cuadrillas.titulo },
  },
  {
    path: '/planilla/cuadrillas/:cuadrillaId/editar',
    name: 'planilla.cuadrillas.editar',
    component: () => import('./paginas/FormularioDeCuadrilla.vue'),
    props: true,
    meta: { permiso: 'planilla.cuadrillas.editar', titulo: cuadrillas.editar },
  },
];

/** Las jornadas (operación): anotarlas en el lugar de trabajo y repartirlas entre personas. */
const RUTAS_DE_JORNADAS: RouteRecordRaw[] = [
  {
    path: '/planilla/jornadas',
    name: 'planilla.jornadas',
    component: () => import('./paginas/ListaDeJornadas.vue'),
    meta: { permiso: 'planilla.jornadas-de-cuadrilla.ver', titulo: jornadas.titulo },
  },
  {
    path: '/planilla/jornadas/nueva',
    name: 'planilla.jornadas.nueva',
    component: () => import('./paginas/AnotarJornada.vue'),
    meta: { permiso: 'planilla.jornadas-de-cuadrilla.crear', titulo: jornadas.nueva },
  },
  {
    path: '/planilla/jornadas/:jornadaId',
    name: 'planilla.jornadas.ficha',
    component: () => import('./paginas/FichaDeJornada.vue'),
    props: true,
    meta: { permiso: 'planilla.jornadas-de-cuadrilla.ver', titulo: jornadas.titulo },
  },
  {
    path: '/planilla/jornadas/:jornadaId/repartir',
    name: 'planilla.jornadas.repartir',
    component: () => import('./paginas/RepartirJornada.vue'),
    props: true,
    meta: {
      permiso: 'planilla.jornadas-de-cuadrilla.repartir',
      ademasPermisos: ['planilla.jornadas-de-cuadrilla.ver'],
      titulo: jornadas.repartir,
    },
  },
];

export const RUTAS_DE_CUADRILLAS: RouteRecordRaw[] = [...RUTAS_DEL_CATALOGO, ...RUTAS_DE_JORNADAS];

export const ENTRADAS_DE_CUADRILLAS: EntradaMenu[] = [
  {
    titulo: cuadrillas.titulo,
    ruta: '/planilla/cuadrillas',
    icono: UsersRound,
    seccion: 'administracion',
    permiso: 'planilla.cuadrillas.ver',
  },
  {
    titulo: jornadas.titulo,
    ruta: '/planilla/jornadas',
    icono: CalendarCheck,
    seccion: 'operacion',
    permiso: 'planilla.jornadas-de-cuadrilla.ver',
  },
];
