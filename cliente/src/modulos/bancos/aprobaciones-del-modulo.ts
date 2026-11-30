import { ShieldCheck } from 'lucide-vue-next';
import type { RouteRecordRaw } from 'vue-router';
import type { EntradaMenu } from '@/modulos/core/tipos';
import { VENTANAS_BANCOS } from './textos';

/** La bandeja de solicitudes de aprobación (aparte para que `modulo.ts` no crezca de más). */
export const RUTAS_DE_APROBACIONES: RouteRecordRaw[] = [
  {
    path: '/bancos/solicitudes',
    name: 'bancos.solicitudes',
    component: () => import('./paginas/BandejaDeSolicitudes.vue'),
    meta: { permiso: 'bancos.solicitudes.ver', titulo: VENTANAS_BANCOS.solicitudes.titulo },
  },
];

/** Su entrada del menú, en Operación. */
export const ENTRADAS_DE_APROBACIONES: EntradaMenu[] = [
  {
    titulo: VENTANAS_BANCOS.solicitudes.titulo,
    ruta: '/bancos/solicitudes',
    icono: ShieldCheck,
    seccion: 'operacion',
    permiso: 'bancos.solicitudes.ver',
  },
];
