import { Banknote, HandCoins, ReceiptText } from 'lucide-vue-next';
import type { RouteRecordRaw } from 'vue-router';
import type { EntradaMenu } from '@/modulos/core/tipos';
import { formasDisponibles } from './composables/cobros/formas-del-cobro';
import { VENTANAS_DE_COBROS } from './textos-de-cobros';
import { VENTANAS_DE_DEPOSITOS } from './textos-de-depositos';

const PERMISO_DE_VER = 'cuentas-por-cobrar.cobros.ver';

/** Cobrar, la lista de cobros, la ficha de cada uno y su recibo imprimible. */
export const rutasDeCobros: RouteRecordRaw[] = [
  {
    path: '/cuentas-por-cobrar/cobros',
    name: 'cuentas-por-cobrar.cobros',
    component: () => import('./paginas/ListaDeCobros.vue'),
    meta: { permiso: PERMISO_DE_VER, titulo: VENTANAS_DE_COBROS.titulo },
  },
  {
    path: '/cuentas-por-cobrar/cobros/nuevo',
    name: 'cuentas-por-cobrar.cobros.nuevo',
    component: () => import('./paginas/NuevoCobro.vue'),
    meta: { permiso: 'cuentas-por-cobrar.cobros.crear', titulo: VENTANAS_DE_COBROS.nuevo },
  },
  {
    path: '/cuentas-por-cobrar/depositos-de-efectivo',
    name: 'cuentas-por-cobrar.depositos-de-efectivo',
    component: () => import('./paginas/ListaDeDepositosDeEfectivo.vue'),
    meta: { permiso: PERMISO_DE_VER, titulo: VENTANAS_DE_DEPOSITOS.titulo },
  },
  {
    path: '/cuentas-por-cobrar/depositos-de-efectivo/:id',
    name: 'cuentas-por-cobrar.depositos-de-efectivo.ficha',
    component: () => import('./paginas/FichaDeDepositoDeEfectivo.vue'),
    props: ({ params }) => ({ id: String(params.id) }),
    meta: { permiso: PERMISO_DE_VER, titulo: VENTANAS_DE_DEPOSITOS.ficha },
  },
  {
    path: '/cuentas-por-cobrar/cobros/:id',
    name: 'cuentas-por-cobrar.cobros.ficha',
    component: () => import('./paginas/FichaDeCobro.vue'),
    props: ({ params }) => ({ id: String(params.id) }),
    meta: { permiso: PERMISO_DE_VER, titulo: VENTANAS_DE_COBROS.ficha },
  },
  {
    path: '/cuentas-por-cobrar/cobros/:id/recibo',
    name: 'cuentas-por-cobrar.cobros.recibo',
    component: () => import('./paginas/ReciboDeCobro.vue'),
    props: ({ params }) => ({ id: String(params.id) }),
    meta: { permiso: PERMISO_DE_VER, titulo: VENTANAS_DE_COBROS.recibo },
  },
];

export const entradasDeCobros: EntradaMenu[] = [
  {
    titulo: VENTANAS_DE_COBROS.nuevo,
    ruta: '/cuentas-por-cobrar/cobros/nuevo',
    icono: HandCoins,
    seccion: 'operacion',
    permiso: 'cuentas-por-cobrar.cobros.crear',
    // Sin ninguna forma de cobrar aquí la opción no lleva a nada; por enlace, la pantalla explica por qué.
    disponible: ({ moduloActivo, puede }) =>
      formasDisponibles({
        bancosActivo: moduloActivo('bancos'),
        libroDeVentasActivo: moduloActivo('libro-de-ventas'),
        puedeCobrarDirecto: puede('cuentas-por-cobrar.cobros.directo'),
      }).length > 0,
  },
  {
    titulo: VENTANAS_DE_COBROS.titulo,
    ruta: '/cuentas-por-cobrar/cobros',
    icono: ReceiptText,
    seccion: 'operacion',
    permiso: PERMISO_DE_VER,
  },
  {
    titulo: VENTANAS_DE_DEPOSITOS.titulo,
    ruta: '/cuentas-por-cobrar/depositos-de-efectivo',
    icono: Banknote,
    seccion: 'operacion',
    permiso: PERMISO_DE_VER,
    requiereModulo: 'bancos',
  },
];
