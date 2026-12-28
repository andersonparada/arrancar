import { conEspeciesQue } from './disponibilidad-por-especie';
import { ArrowRightLeft, Fence, HeartCrack, Layers, Layers2, Truck } from 'lucide-vue-next';
import type { RouteRecordRaw } from 'vue-router';
import type { EntradaMenu } from '@/modulos/core/tipos';
import { admiteCabezas } from './composables/cabezas/lotes-por-cabezas';
import { VENTANAS_GANADERIA } from './textos';

/** Rutas de los lotes y planes de levante, Mover, Traslados y Potreros (GAN-4c). */
export const RUTAS_DE_LOTES_Y_TRASLADOS: RouteRecordRaw[] = [
  {
    path: '/ganaderia/lotes',
    name: 'ganaderia.lotes',
    component: () => import('./paginas/ListaDeLotes.vue'),
    props: { modo: 'operacion' },
    meta: { permiso: 'ganaderia.lotes.ver', titulo: VENTANAS_GANADERIA.lotesDeOperacion.titulo },
  },
  {
    path: '/ganaderia/administracion/lotes',
    name: 'ganaderia.lotes.administracion',
    component: () => import('./paginas/ListaDeLotes.vue'),
    props: { modo: 'administracion' },
    meta: { permiso: 'ganaderia.lotes.ver', titulo: VENTANAS_GANADERIA.lotes.titulo },
  },
  {
    path: '/ganaderia/lotes/nuevo',
    name: 'ganaderia.lotes.nuevo',
    component: () => import('./paginas/FormularioDeLote.vue'),
    meta: { permiso: 'ganaderia.lotes.crear', titulo: VENTANAS_GANADERIA.lotes.nuevo },
  },
  {
    path: '/ganaderia/lotes/:loteId',
    name: 'ganaderia.lotes.ficha',
    component: () => import('./paginas/FichaDeLote.vue'),
    props: true,
    meta: { permiso: 'ganaderia.lotes.ver', titulo: VENTANAS_GANADERIA.lotesDeOperacion.titulo },
  },
  {
    path: '/ganaderia/lotes/:loteId/editar',
    name: 'ganaderia.lotes.editar',
    component: () => import('./paginas/FormularioDeLote.vue'),
    props: true,
    meta: { permiso: 'ganaderia.lotes.editar', titulo: VENTANAS_GANADERIA.lotes.editar },
  },
  {
    path: '/ganaderia/muertes',
    name: 'ganaderia.muertes',
    component: () => import('./paginas/MuertesDelDia.vue'),
    meta: { permiso: 'ganaderia.muertes.crear', titulo: VENTANAS_GANADERIA.muertes.titulo },
  },
  {
    path: '/ganaderia/mover',
    name: 'ganaderia.mover',
    component: () => import('./paginas/MoverAnimales.vue'),
    meta: { permiso: 'ganaderia.traslados.crear', titulo: VENTANAS_GANADERIA.mover.titulo },
  },
  {
    path: '/ganaderia/traslados',
    name: 'ganaderia.traslados',
    component: () => import('./paginas/ListaDeTraslados.vue'),
    meta: { permiso: 'ganaderia.traslados.ver', titulo: VENTANAS_GANADERIA.traslados.titulo },
  },
  {
    path: '/ganaderia/potreros',
    name: 'ganaderia.potreros',
    component: () => import('./paginas/ListaDePotreros.vue'),
    meta: { permiso: 'ganaderia.potreros.ver', titulo: VENTANAS_GANADERIA.potreros.titulo },
  },
];

/** Las opciones de menú de esas pantallas: la operación del día y, aparte, lo que se administra. */
export const ENTRADAS_DE_LOTES_Y_TRASLADOS: EntradaMenu[] = [
  {
    titulo: VENTANAS_GANADERIA.lotesDeOperacion.titulo,
    ruta: '/ganaderia/lotes',
    icono: Layers,
    seccion: 'operacion',
    permiso: 'ganaderia.lotes.ver',
  },
  {
    titulo: VENTANAS_GANADERIA.muertes.titulo,
    ruta: '/ganaderia/muertes',
    icono: HeartCrack,
    seccion: 'operacion',
    permiso: 'ganaderia.muertes.crear',
    ademasPermisos: ['ganaderia.lotes.ver'],
    // Solo quien maneja especies que se llevan por cabezas: los demás no ven nada nuevo.
    disponible: ({ config }) => admiteCabezas(config?.('ganaderia.especies.habilitadas', []) ?? []),
  },
  {
    titulo: VENTANAS_GANADERIA.mover.titulo,
    ruta: '/ganaderia/mover',
    icono: ArrowRightLeft,
    seccion: 'operacion',
    permiso: 'ganaderia.traslados.crear',
  },
  {
    titulo: VENTANAS_GANADERIA.traslados.titulo,
    ruta: '/ganaderia/traslados',
    icono: Truck,
    seccion: 'operacion',
    permiso: 'ganaderia.traslados.ver',
  },
  {
    titulo: VENTANAS_GANADERIA.lotes.titulo,
    ruta: '/ganaderia/administracion/lotes',
    icono: Layers2,
    seccion: 'administracion',
    permiso: 'ganaderia.lotes.ver',
  },
  {
    titulo: VENTANAS_GANADERIA.potreros.titulo,
    ruta: '/ganaderia/potreros',
    disponible: conEspeciesQue('pastoreo'),
    icono: Fence,
    seccion: 'administracion',
    permiso: 'ganaderia.potreros.ver',
  },
];
