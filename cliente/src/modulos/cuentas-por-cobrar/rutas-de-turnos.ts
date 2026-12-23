import { Clock } from 'lucide-vue-next';
import type { RouteRecordRaw } from 'vue-router';
import type { EntradaMenu } from '@/modulos/core/tipos';
import { CON_CAJA } from './requisitos-de-la-caja';
import { VENTANAS_CUENTAS_POR_COBRAR } from './textos';

const { turnos } = VENTANAS_CUENTAS_POR_COBRAR;

/** Las rutas de la operación diaria de la caja: los turnos y su apertura. */
export const RUTAS_DE_TURNOS: RouteRecordRaw[] = [
  {
    path: '/cuentas-por-cobrar/turnos',
    name: 'cuentas-por-cobrar.turnos',
    component: () => import('./paginas/ListaDeTurnos.vue'),
    meta: { permiso: 'cuentas-por-cobrar.turnos.ver', titulo: turnos.titulo },
  },
];

/** La entrada del menú de los turnos (sección operación). */
export const ENTRADAS_DE_TURNOS: EntradaMenu[] = [
  {
    titulo: turnos.titulo,
    ruta: '/cuentas-por-cobrar/turnos',
    icono: Clock,
    seccion: 'operacion',
    permiso: 'cuentas-por-cobrar.turnos.ver',
    ...CON_CAJA,
  },
];
