import { CalendarClock } from 'lucide-vue-next';
import type { RouteRecordRaw } from 'vue-router';
import type { EntradaMenu } from '@/modulos/core/tipos';
import { VENTANAS_CUENTAS_POR_PAGAR } from './textos';

const ventana = VENTANAS_CUENTAS_POR_PAGAR.plazos;

/** Los plazos de crédito de los proveedores. */
export const rutasDePlazos: RouteRecordRaw[] = [
  {
    path: '/cuentas-por-pagar/plazos',
    name: 'cuentas-por-pagar.plazos',
    component: () => import('./paginas/PlazosDeProveedores.vue'),
    meta: { permiso: 'terceros.ver', titulo: ventana.titulo },
  },
];

export const entradasDePlazos: EntradaMenu[] = [
  {
    titulo: ventana.titulo,
    ruta: '/cuentas-por-pagar/plazos',
    icono: CalendarClock,
    seccion: 'administracion',
    permiso: 'terceros.ver',
    // Con solo `terceros.ver` (una cajera) los plazos de crédito no son asunto suyo.
    ademasPermisos: ['cuentas-por-pagar.documentos.ver'],
  },
];
