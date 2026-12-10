import { ClipboardCheck, ShieldCheck } from 'lucide-vue-next';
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
  {
    path: '/bancos/solicitudes-de-pago',
    name: 'bancos.solicitudes-de-pago',
    component: () => import('./paginas/ReporteDeSolicitudes.vue'),
    meta: { permiso: 'bancos.solicitudes.ver', titulo: VENTANAS_BANCOS.reporteDeSolicitudes.titulo },
  },
];

/** Sus entradas del menú: la bandeja en Operación y el reporte en Reportes. */
export const ENTRADAS_DE_APROBACIONES: EntradaMenu[] = [
  {
    titulo: VENTANAS_BANCOS.solicitudes.titulo,
    ruta: '/bancos/solicitudes',
    icono: ShieldCheck,
    seccion: 'operacion',
    permiso: 'bancos.solicitudes.ver',
  },
  {
    titulo: VENTANAS_BANCOS.reporteDeSolicitudes.titulo,
    ruta: '/bancos/solicitudes-de-pago',
    icono: ClipboardCheck,
    seccion: 'reportes',
    permiso: 'bancos.solicitudes.ver',
  },
];
