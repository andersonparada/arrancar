import { CloudHail, Warehouse } from 'lucide-vue-next';
import type { EntradaMenu } from '@/modulos/core/tipos';
import type { RouteRecordRaw } from 'vue-router';
import { VENTANAS_CULTIVOS } from './textos';

/** Las rutas de la cosecha: registrar cosecha y pérdida desde el campo, y sus listas. */
export const RUTAS_DE_COSECHA: RouteRecordRaw[] = [
  {
    path: '/cultivos/campo/cosecha',
    name: 'cultivos.campo.cosecha',
    component: () => import('./paginas/RegistrarCosecha.vue'),
    meta: { permiso: 'cultivos.cosechas.crear', titulo: VENTANAS_CULTIVOS.registrarCosecha.titulo },
  },
  {
    path: '/cultivos/campo/perdida',
    name: 'cultivos.campo.perdida',
    component: () => import('./paginas/RegistrarPerdida.vue'),
    meta: { permiso: 'cultivos.perdidas.crear', titulo: VENTANAS_CULTIVOS.registrarPerdida.titulo },
  },
  {
    path: '/cultivos/cosechas',
    name: 'cultivos.cosechas',
    component: () => import('./paginas/ListaDeCosechas.vue'),
    meta: { permiso: 'cultivos.cosechas.ver', titulo: VENTANAS_CULTIVOS.cosechas.titulo },
  },
  {
    path: '/cultivos/perdidas',
    name: 'cultivos.perdidas',
    component: () => import('./paginas/ListaDePerdidas.vue'),
    meta: { permiso: 'cultivos.perdidas.ver', titulo: VENTANAS_CULTIVOS.perdidas.titulo },
  },
];

/** Las entradas del menú de Operación para las cosechas y las pérdidas. */
export const ENTRADAS_DE_COSECHA: EntradaMenu[] = [
  {
    titulo: VENTANAS_CULTIVOS.cosechas.titulo,
    ruta: '/cultivos/cosechas',
    destacada: 2,
    icono: Warehouse,
    seccion: 'operacion',
    permiso: 'cultivos.cosechas.ver',
  },
  {
    titulo: VENTANAS_CULTIVOS.perdidas.titulo,
    ruta: '/cultivos/perdidas',
    icono: CloudHail,
    seccion: 'operacion',
    permiso: 'cultivos.perdidas.ver',
  },
];
