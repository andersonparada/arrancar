import { BookOpenCheck, Calculator } from 'lucide-vue-next';
import type { RouteRecordRaw } from 'vue-router';
import type { EntradaMenu } from '@/modulos/core/tipos';
import { VENTANAS_INVENTARIOS } from './textos';

/** Las rutas de administración que no son catálogos de `modulo.ts` (aparte para que no crezca de más). */
export const RUTAS_DE_ADMINISTRACION: RouteRecordRaw[] = [
  {
    path: '/inventarios/politica-de-costeo',
    name: 'inventarios.politica-de-costeo',
    component: () => import('./paginas/PoliticaDeCosteo.vue'),
    meta: { permiso: 'inventarios.metodo-de-costeo.ver', titulo: VENTANAS_INVENTARIOS.politicaDeCosteo.titulo },
  },
  {
    path: '/inventarios/autorizaciones-del-libro',
    name: 'inventarios.autorizaciones-del-libro',
    component: () => import('./paginas/ListaDeAutorizacionesDelLibro.vue'),
    meta: {
      permiso: 'inventarios.autorizaciones-del-libro.ver',
      requiereModulo: 'libro-de-compras',
      titulo: VENTANAS_INVENTARIOS.autorizacionesDelLibro.titulo,
    },
  },
];

export const ENTRADAS_DE_ADMINISTRACION: EntradaMenu[] = [
  {
    titulo: VENTANAS_INVENTARIOS.politicaDeCosteo.titulo,
    ruta: '/inventarios/politica-de-costeo',
    icono: Calculator,
    seccion: 'administracion',
    permiso: 'inventarios.metodo-de-costeo.ver',
  },
  {
    titulo: VENTANAS_INVENTARIOS.autorizacionesDelLibro.titulo,
    ruta: '/inventarios/autorizaciones-del-libro',
    icono: BookOpenCheck,
    seccion: 'administracion',
    permiso: 'inventarios.autorizaciones-del-libro.ver',
    requiereModulo: 'libro-de-compras',
  },
];
