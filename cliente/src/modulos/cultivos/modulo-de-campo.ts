import { ClipboardList, FlaskConical, Tractor } from 'lucide-vue-next';
import type { EntradaMenu } from '@/modulos/core/tipos';
import type { RouteRecordRaw } from 'vue-router';
import { VENTANAS_CULTIVOS } from './textos';

/** Las rutas de la operación del campo: Campo, Registrar labor, Aplicar insumos y las listas de Labores y Aplicaciones. */
export const RUTAS_DE_CAMPO: RouteRecordRaw[] = [
  {
    path: '/cultivos/campo',
    name: 'cultivos.campo',
    component: () => import('./paginas/InicioDeCampo.vue'),
    meta: { permiso: 'cultivos.labores.crear', titulo: VENTANAS_CULTIVOS.campo.titulo },
  },
  {
    path: '/cultivos/campo/labor',
    name: 'cultivos.campo.labor',
    component: () => import('./paginas/RegistrarLabor.vue'),
    meta: { permiso: 'cultivos.labores.crear', titulo: VENTANAS_CULTIVOS.registrarLabor.titulo },
  },
  {
    path: '/cultivos/campo/insumos',
    name: 'cultivos.campo.insumos',
    component: () => import('./paginas/RegistrarAplicacion.vue'),
    meta: { permiso: 'cultivos.aplicaciones.crear', titulo: VENTANAS_CULTIVOS.aplicarInsumos.titulo },
  },
  {
    path: '/cultivos/aplicaciones',
    name: 'cultivos.aplicaciones',
    component: () => import('./paginas/ListaDeAplicaciones.vue'),
    meta: { permiso: 'cultivos.aplicaciones.ver', titulo: VENTANAS_CULTIVOS.aplicaciones.titulo },
  },
  {
    path: '/cultivos/labores',
    name: 'cultivos.labores',
    component: () => import('./paginas/ListaDeLabores.vue'),
    meta: { permiso: 'cultivos.labores.ver', titulo: VENTANAS_CULTIVOS.labores.titulo },
  },
];

/** Las entradas del menú de Operación del campo. */
export const ENTRADAS_DE_CAMPO: EntradaMenu[] = [
  {
    titulo: VENTANAS_CULTIVOS.campo.titulo,
    ruta: '/cultivos/campo',
    icono: Tractor,
    seccion: 'operacion',
    permiso: 'cultivos.labores.crear',
  },
  {
    titulo: VENTANAS_CULTIVOS.labores.titulo,
    ruta: '/cultivos/labores',
    icono: ClipboardList,
    seccion: 'operacion',
    permiso: 'cultivos.labores.ver',
  },
  {
    titulo: VENTANAS_CULTIVOS.aplicaciones.titulo,
    ruta: '/cultivos/aplicaciones',
    icono: FlaskConical,
    seccion: 'operacion',
    permiso: 'cultivos.aplicaciones.ver',
  },
];
