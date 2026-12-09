import { FileMinus2 } from 'lucide-vue-next';
import type { RouteRecordRaw } from 'vue-router';
import type { EntradaMenu } from '@/modulos/core/tipos';
import { VENTANAS_DE_APLICACIONES } from './textos-de-aplicaciones';

const PERMISO = 'cuentas-por-cobrar.cobros.aplicar';

/** Aplicar una nota con saldo libre a facturas del cliente; acepta `clienteId` y `notaId` en la dirección. */
export const rutasDeAplicaciones: RouteRecordRaw[] = [
  {
    path: '/cuentas-por-cobrar/notas/aplicar',
    name: 'cuentas-por-cobrar.notas.aplicar',
    component: () => import('./paginas/AplicarNotaDeCredito.vue'),
    meta: { permiso: PERMISO, titulo: VENTANAS_DE_APLICACIONES.titulo },
  },
];

export const entradasDeAplicaciones: EntradaMenu[] = [
  {
    titulo: VENTANAS_DE_APLICACIONES.titulo,
    ruta: '/cuentas-por-cobrar/notas/aplicar',
    icono: FileMinus2,
    seccion: 'operacion',
    permiso: PERMISO,
  },
];
