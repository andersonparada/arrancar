import { Wallet } from 'lucide-vue-next';
import type { RouteRecordRaw } from 'vue-router';
import type { EntradaMenu } from '@/modulos/core/tipos';
import { VENTANAS_CUENTAS_POR_PAGAR } from './textos';
import {
  MODULO_DEL_DINERO_GUARDADO,
  PERMISO_DE_PAGAR_EN_EFECTIVO as PERMISO_DE_PAGAR,
  PERMISO_DE_SACAR_LO_GUARDADO,
  RUTA_DE_PAGAR_CON_LO_GUARDADO,
  TEXTOS_DE_LO_GUARDADO,
} from './textos-de-lo-guardado';

const ventana = VENTANAS_CUENTAS_POR_PAGAR.retiros;

/** Los retiros de efectivo, el reparto de su efectivo entre proveedores y los recibos que se imprimen al terminar. */
export const rutasDeRetiros: RouteRecordRaw[] = [
  {
    path: '/cuentas-por-pagar/retiros',
    name: 'cuentas-por-pagar.retiros',
    component: () => import('./paginas/ListaDeRetiros.vue'),
    meta: { permiso: 'cuentas-por-pagar.retiros.ver', titulo: ventana.titulo },
  },
  {
    path: '/cuentas-por-pagar/retiros/:id',
    name: 'cuentas-por-pagar.retiros.ficha',
    component: () => import('./paginas/FichaDeRetiro.vue'),
    props: ({ params }) => ({ id: String(params.id) }),
    meta: { permiso: 'cuentas-por-pagar.retiros.ver', titulo: ventana.ficha },
  },
  {
    path: '/cuentas-por-pagar/retiros/:id/pagar',
    name: 'cuentas-por-pagar.retiros.pagar',
    component: () => import('./paginas/PagoEnEfectivo.vue'),
    props: ({ params }) => ({ id: String(params.id) }),
    meta: { permiso: PERMISO_DE_PAGAR, titulo: ventana.pagar },
  },
  {
    path: '/cuentas-por-pagar/pagos/efectivo',
    name: 'cuentas-por-pagar.pagos.efectivo',
    component: () => import('./paginas/EleccionDeRetiroParaPagar.vue'),
    meta: { permiso: PERMISO_DE_PAGAR, titulo: ventana.elegir },
  },
  {
    path: '/cuentas-por-pagar/pagos/con-dinero-guardado',
    name: RUTA_DE_PAGAR_CON_LO_GUARDADO,
    component: () => import('./paginas/PagoConLoGuardado.vue'),
    meta: {
      permiso: PERMISO_DE_PAGAR,
      ademasPermisos: [PERMISO_DE_SACAR_LO_GUARDADO],
      requiereModulo: MODULO_DEL_DINERO_GUARDADO,
      titulo: TEXTOS_DE_LO_GUARDADO.titulo,
    },
  },
  {
    path: '/cuentas-por-pagar/pagos/recibos',
    name: 'cuentas-por-pagar.pagos.recibos',
    component: () => import('./paginas/RecibosDeEfectivo.vue'),
    meta: { permiso: 'cuentas-por-pagar.pagos.ver', titulo: ventana.recibos },
  },
];

export const entradasDeRetiros: EntradaMenu[] = [
  {
    titulo: ventana.titulo,
    ruta: '/cuentas-por-pagar/retiros',
    icono: Wallet,
    seccion: 'operacion',
    permiso: 'cuentas-por-pagar.retiros.ver',
  },
];
