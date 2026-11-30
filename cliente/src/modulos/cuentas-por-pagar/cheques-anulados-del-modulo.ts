import { FileX } from 'lucide-vue-next';
import type { RouteRecordRaw } from 'vue-router';
import type { EntradaMenu } from '@/modulos/core/tipos';
import { VENTANAS_DE_CHEQUES_ANULADOS } from './textos-de-cheques-de-apertura';

const PERMISO_DE_VER = 'cuentas-por-pagar.cheques-de-apertura-anulados.ver';

/** La bandeja de cheques de apertura anulados. */
export const rutasDeChequesAnulados: RouteRecordRaw[] = [
  {
    path: '/cuentas-por-pagar/cheques-de-apertura-anulados',
    name: 'cuentas-por-pagar.cheques-de-apertura-anulados',
    component: () => import('./paginas/ChequesDeAperturaAnulados.vue'),
    meta: { permiso: PERMISO_DE_VER, titulo: VENTANAS_DE_CHEQUES_ANULADOS.titulo },
  },
];

export const entradasDeChequesAnulados: EntradaMenu[] = [
  {
    titulo: VENTANAS_DE_CHEQUES_ANULADOS.titulo,
    ruta: '/cuentas-por-pagar/cheques-de-apertura-anulados',
    icono: FileX,
    seccion: 'operacion',
    permiso: PERMISO_DE_VER,
  },
];
