import { Wallet } from 'lucide-vue-next';
import type { RouteRecordRaw } from 'vue-router';
import type { EntradaMenu } from '@/modulos/core/tipos';
import { VENTANAS_CUENTAS_POR_COBRAR } from './textos';

const { cajas } = VENTANAS_CUENTAS_POR_COBRAR;

/** Las rutas de las cajas: lista, alta, ficha y edición. */
export const RUTAS_DE_CAJAS: RouteRecordRaw[] = [
  {
    path: '/cuentas-por-cobrar/cajas',
    name: 'cuentas-por-cobrar.cajas',
    component: () => import('./paginas/ListaDeCajas.vue'),
    meta: { permiso: 'cuentas-por-cobrar.cajas.ver', titulo: cajas.titulo },
  },
  {
    path: '/cuentas-por-cobrar/cajas/nuevo',
    name: 'cuentas-por-cobrar.cajas.nuevo',
    component: () => import('./paginas/FormularioDeCaja.vue'),
    meta: { permiso: 'cuentas-por-cobrar.cajas.crear', titulo: cajas.nuevo },
  },
  {
    path: '/cuentas-por-cobrar/cajas/:cajaId',
    name: 'cuentas-por-cobrar.cajas.ficha',
    component: () => import('./paginas/FichaDeCaja.vue'),
    props: true,
    meta: { permiso: 'cuentas-por-cobrar.cajas.ver', titulo: cajas.titulo },
  },
  {
    path: '/cuentas-por-cobrar/cajas/:cajaId/editar',
    name: 'cuentas-por-cobrar.cajas.editar',
    component: () => import('./paginas/FormularioDeCaja.vue'),
    props: true,
    meta: { permiso: 'cuentas-por-cobrar.cajas.editar', titulo: cajas.editar },
  },
];

/** La entrada del menú de las cajas (sección administración). */
export const ENTRADAS_DE_CAJAS: EntradaMenu[] = [
  {
    titulo: cajas.titulo,
    ruta: '/cuentas-por-cobrar/cajas',
    icono: Wallet,
    seccion: 'administracion',
    permiso: 'cuentas-por-cobrar.cajas.ver',
  },
];
