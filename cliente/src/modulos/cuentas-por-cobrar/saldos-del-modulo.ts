import { PiggyBank, Undo2 } from 'lucide-vue-next';
import type { RouteRecordRaw } from 'vue-router';
import type { EntradaMenu } from '@/modulos/core/tipos';
import { VENTANAS_DE_SALDOS } from './textos-de-saldos';

const PERMISO_DE_VER = 'cuentas-por-cobrar.cobros.ver';
const CARTERA = 'cuentas-por-cobrar.funciones.cartera';

/** Saldos a favor y devoluciones. Leer no pide la función; el menú solo se muestra con la cartera encendida. */
export const rutasDeSaldos: RouteRecordRaw[] = [
  {
    path: '/cuentas-por-cobrar/saldos-a-favor',
    name: 'cuentas-por-cobrar.saldos-a-favor',
    component: () => import('./paginas/SaldoAFavorDelCliente.vue'),
    meta: { permiso: PERMISO_DE_VER, titulo: VENTANAS_DE_SALDOS.saldoAFavor },
  },
  {
    path: '/cuentas-por-cobrar/devoluciones',
    name: 'cuentas-por-cobrar.devoluciones',
    component: () => import('./paginas/ListaDeDevoluciones.vue'),
    meta: { permiso: PERMISO_DE_VER, titulo: VENTANAS_DE_SALDOS.devoluciones },
  },
  {
    path: '/cuentas-por-cobrar/devoluciones/nueva',
    name: 'cuentas-por-cobrar.devoluciones.nueva',
    component: () => import('./paginas/NuevaDevolucion.vue'),
    meta: {
      permiso: 'cuentas-por-cobrar.devoluciones.crear',
      requiereFuncion: CARTERA,
      titulo: VENTANAS_DE_SALDOS.nueva,
    },
  },
  {
    path: '/cuentas-por-cobrar/devoluciones/:id',
    name: 'cuentas-por-cobrar.devoluciones.ficha',
    component: () => import('./paginas/FichaDeDevolucion.vue'),
    props: ({ params }) => ({ id: String(params.id) }),
    meta: { permiso: PERMISO_DE_VER, titulo: VENTANAS_DE_SALDOS.ficha },
  },
];

export const entradasDeSaldos: EntradaMenu[] = [
  {
    titulo: VENTANAS_DE_SALDOS.saldoAFavor,
    ruta: '/cuentas-por-cobrar/saldos-a-favor',
    icono: PiggyBank,
    seccion: 'operacion',
    permiso: PERMISO_DE_VER,
    requiereFuncion: CARTERA,
  },
  {
    titulo: VENTANAS_DE_SALDOS.devoluciones,
    ruta: '/cuentas-por-cobrar/devoluciones',
    icono: Undo2,
    seccion: 'operacion',
    permiso: PERMISO_DE_VER,
    requiereFuncion: CARTERA,
  },
];
