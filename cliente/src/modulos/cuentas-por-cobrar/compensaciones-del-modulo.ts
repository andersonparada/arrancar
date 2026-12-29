import { ArrowLeftRight } from 'lucide-vue-next';
import type { RouteRecordRaw } from 'vue-router';
import type { EntradaMenu } from '@/modulos/core/tipos';
import { VENTANAS_DE_COMPENSACIONES as TEXTOS } from './textos-de-compensaciones';

const PERMISO_DE_VER = 'cuentas-por-cobrar.compensaciones.ver';
const RUTA = '/cuentas-por-cobrar/compensaciones';
const RUTA_DEL_REPORTE = `${RUTA}/reporte`;

/** Compensar lo que se debe con lo que nos deben. Lo ya registrado se sigue viendo sin poder compensar más. */
export const rutasDeCompensaciones: RouteRecordRaw[] = [
  {
    path: RUTA,
    name: 'cuentas-por-cobrar.compensaciones',
    component: () => import('./paginas/ListaDeCompensaciones.vue'),
    meta: { permiso: PERMISO_DE_VER, titulo: TEXTOS.titulo },
  },
  {
    path: `${RUTA}/nueva`,
    name: 'cuentas-por-cobrar.compensaciones.nueva',
    component: () => import('./paginas/NuevaCompensacion.vue'),
    meta: { permiso: 'cuentas-por-cobrar.compensaciones.crear', titulo: TEXTOS.nueva },
  },
  {
    path: RUTA_DEL_REPORTE,
    name: 'cuentas-por-cobrar.compensaciones.reporte',
    component: () => import('./paginas/ReporteDeCompensaciones.vue'),
    meta: { permiso: PERMISO_DE_VER, titulo: TEXTOS.reporte },
  },
  {
    path: `${RUTA}/:id`,
    name: 'cuentas-por-cobrar.compensaciones.ficha',
    component: () => import('./paginas/FichaDeCompensacion.vue'),
    props: ({ params }) => ({ id: String(params.id) }),
    meta: { permiso: PERMISO_DE_VER, titulo: TEXTOS.ficha },
  },
];

export const entradasDeCompensaciones: EntradaMenu[] = [
  {
    titulo: TEXTOS.titulo,
    ruta: RUTA,
    icono: ArrowLeftRight,
    seccion: 'operacion',
    permiso: PERMISO_DE_VER,
    requiereFuncion: 'cuentas-por-cobrar.funciones.cartera',
  },
  {
    titulo: TEXTOS.reporte,
    ruta: RUTA_DEL_REPORTE,
    icono: ArrowLeftRight,
    seccion: 'reportes',
    permiso: PERMISO_DE_VER,
    requiereFuncion: 'cuentas-por-cobrar.funciones.cartera',
  },
];
