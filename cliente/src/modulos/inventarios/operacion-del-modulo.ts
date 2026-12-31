import { ArrowLeftRight, PackageCheck, PackageSearch, Scale, Truck } from 'lucide-vue-next';
import type { RouteRecordRaw } from 'vue-router';
import type { EntradaMenu } from '@/modulos/core/tipos';
import { ENTRADA_DE_POR_FACTURAR, RUTAS_DE_POR_FACTURAR } from './rutas-de-por-facturar';
import { RUTAS_DE_TRASLADOS } from './rutas-de-traslados';
import { VENTANAS_INVENTARIOS } from './textos';

/** Las rutas de la operación diaria: existencias, movimientos, por recibir y traslados. */
export const RUTAS_DE_OPERACION: RouteRecordRaw[] = [
  {
    path: '/inventarios/existencias',
    name: 'inventarios.existencias',
    component: () => import('./paginas/ListaDeExistencias.vue'),
    meta: { permiso: 'inventarios.existencias.ver', titulo: VENTANAS_INVENTARIOS.existencias.titulo },
  },
  {
    path: '/inventarios/existencias/:articuloId',
    name: 'inventarios.existencias.kardex',
    component: () => import('./paginas/KardexDeArticulo.vue'),
    props: true,
    meta: { permiso: 'inventarios.existencias.ver', titulo: VENTANAS_INVENTARIOS.existencias.titulo },
  },
  {
    path: '/inventarios/movimientos',
    name: 'inventarios.movimientos',
    component: () => import('./paginas/ListaDeMovimientos.vue'),
    meta: { permiso: 'inventarios.existencias.ver', titulo: VENTANAS_INVENTARIOS.movimientos.titulo },
  },
  {
    path: '/inventarios/movimientos/entrada',
    name: 'inventarios.movimientos.entrada',
    component: () => import('./paginas/FormularioDeEntrada.vue'),
    meta: { permiso: 'inventarios.entradas.crear', titulo: VENTANAS_INVENTARIOS.entrada.titulo },
  },
  {
    path: '/inventarios/movimientos/salida',
    name: 'inventarios.movimientos.salida',
    component: () => import('./paginas/FormularioDeSalida.vue'),
    meta: { permiso: 'inventarios.salidas.crear', titulo: VENTANAS_INVENTARIOS.salida.titulo },
  },
  {
    path: '/inventarios/movimientos/costo-adicional',
    name: 'inventarios.movimientos.costo-adicional',
    component: () => import('./paginas/FormularioDeCostoAdicional.vue'),
    meta: {
      permiso: 'inventarios.costos-adicionales.crear',
      requiereModulo: 'libro-de-compras',
      titulo: VENTANAS_INVENTARIOS.costoAdicional.titulo,
    },
  },
  {
    path: '/inventarios/movimientos/:documentoId',
    name: 'inventarios.movimientos.ficha',
    component: () => import('./paginas/FichaDeMovimiento.vue'),
    props: true,
    meta: { permiso: 'inventarios.existencias.ver', titulo: VENTANAS_INVENTARIOS.movimientos.titulo },
  },
  {
    path: '/inventarios/por-recibir',
    name: 'inventarios.por-recibir',
    component: () => import('./paginas/PorRecibir.vue'),
    meta: {
      permiso: 'inventarios.recepciones.ver',
      requiereModulo: 'libro-de-compras',
      titulo: VENTANAS_INVENTARIOS.porRecibir.titulo,
    },
  },
  ...RUTAS_DE_POR_FACTURAR,
  ...RUTAS_DE_TRASLADOS,
];

/** Las entradas del menú de la operación diaria (existencias, movimientos, ajustes, por recibir y traslados). */
export const ENTRADAS_DE_OPERACION: EntradaMenu[] = [
  {
    titulo: VENTANAS_INVENTARIOS.existencias.titulo,
    ruta: '/inventarios/existencias',
    destacada: 1,
    icono: PackageSearch,
    seccion: 'operacion',
    permiso: 'inventarios.existencias.ver',
  },
  {
    titulo: VENTANAS_INVENTARIOS.movimientos.titulo,
    ruta: '/inventarios/movimientos',
    icono: ArrowLeftRight,
    seccion: 'operacion',
    permiso: 'inventarios.existencias.ver',
  },
  {
    titulo: VENTANAS_INVENTARIOS.ajustes.titulo,
    ruta: '/inventarios/ajustes',
    icono: Scale,
    seccion: 'operacion',
    permiso: 'inventarios.ajustes.ver',
  },
  {
    titulo: VENTANAS_INVENTARIOS.porRecibir.titulo,
    ruta: '/inventarios/por-recibir',
    icono: PackageCheck,
    seccion: 'operacion',
    permiso: 'inventarios.recepciones.ver',
    requiereModulo: 'libro-de-compras',
  },
  ENTRADA_DE_POR_FACTURAR,
  {
    titulo: VENTANAS_INVENTARIOS.traslados.titulo,
    ruta: '/inventarios/traslados',
    icono: Truck,
    seccion: 'operacion',
    permiso: 'inventarios.existencias.ver',
  },
];
