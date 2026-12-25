import { Coins } from 'lucide-vue-next';
import type { RouteRecordRaw } from 'vue-router';
import type { EntradaMenu } from '@/modulos/core/tipos';
import { PERMISOS_DEL_DINERO, RUTA_DEL_DINERO_GUARDADO, VENTANAS_DEL_DINERO } from './textos-de-dinero-guardado';

/** Quien ve las salidas o los conteos entra; cada botón pide después su permiso. */
const ALGUNO = [PERMISOS_DEL_DINERO.verSalidas, PERMISOS_DEL_DINERO.verConteos];

export const RUTAS_DEL_DINERO_GUARDADO: RouteRecordRaw[] = [
  {
    path: RUTA_DEL_DINERO_GUARDADO,
    name: 'cuentas-por-cobrar.dinero-guardado',
    component: () => import('./paginas/DineroGuardado.vue'),
    meta: { algunPermiso: ALGUNO, requiereModulo: 'cuentas-por-cobrar', titulo: VENTANAS_DEL_DINERO.titulo },
  },
];

export const ENTRADAS_DEL_DINERO_GUARDADO: EntradaMenu[] = [
  {
    titulo: VENTANAS_DEL_DINERO.titulo,
    ruta: RUTA_DEL_DINERO_GUARDADO,
    icono: Coins,
    seccion: 'operacion',
    algunPermiso: ALGUNO,
  },
];
