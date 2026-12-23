import { Coins } from 'lucide-vue-next';
import type { RouteRecordRaw } from 'vue-router';
import type { EntradaMenu } from '@/modulos/core/tipos';
import { FUNCION_DE_CAJA } from './requisitos-de-la-caja';
import { VENTANAS_DE_PAGOS_EN_CAJA } from './textos-de-pagos-en-caja';

const PERMISO = 'cuentas-por-cobrar.pagos.recibir';
const CARTERA = 'cuentas-por-cobrar.funciones.cartera';

/** El cobro en caja y los recibos de un pago. */
export const RUTAS_DE_PAGOS_EN_CAJA: RouteRecordRaw[] = [
  {
    path: '/cuentas-por-cobrar/cobro-en-caja',
    name: 'cuentas-por-cobrar.cobro-en-caja',
    component: () => import('./paginas/CobroEnCaja.vue'),
    meta: {
      permiso: PERMISO,
      requiereModulo: 'bancos',
      requiereFuncion: CARTERA,
      titulo: VENTANAS_DE_PAGOS_EN_CAJA.titulo,
    },
  },
  {
    path: '/cuentas-por-cobrar/cobro-en-caja/recibos/:cobroId',
    name: 'cuentas-por-cobrar.cobro-en-caja.recibos',
    component: () => import('./paginas/RecibosDelPago.vue'),
    props: ({ params }) => ({ cobroId: String(params.cobroId) }),
    meta: { permiso: PERMISO, titulo: VENTANAS_DE_PAGOS_EN_CAJA.recibos },
  },
];

export const ENTRADAS_DE_PAGOS_EN_CAJA: EntradaMenu[] = [
  {
    titulo: VENTANAS_DE_PAGOS_EN_CAJA.titulo,
    ruta: '/cuentas-por-cobrar/cobro-en-caja',
    icono: Coins,
    seccion: 'operacion',
    permiso: PERMISO,
    requiereModulo: 'bancos',
    requiereFuncion: [CARTERA, FUNCION_DE_CAJA],
  },
];
