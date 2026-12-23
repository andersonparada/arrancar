import { ChartColumn, ShieldCheck } from 'lucide-vue-next';
import type { RouteRecordRaw } from 'vue-router';
import type { EntradaMenu } from '@/modulos/core/tipos';
import {
  DEFINICIONES_DE_REPORTES,
  PREFIJO_DE_PERMISO,
} from './composables/reportes-de-ventas/definiciones-de-reportes';
import { RUTA_DE_REPORTES, VENTANAS_DE_REPORTES_DE_VENTAS } from './textos-de-reportes-de-ventas';

const permisoDe = (permiso: string): string => `${PREFIJO_DE_PERMISO}${permiso}`;

/** Un índice y la Auditoría, que se busca por su nombre; no piden la función encendida: solo leen. */
export const ENTRADAS_DE_REPORTES_DE_VENTAS: EntradaMenu[] = [
  {
    titulo: VENTANAS_DE_REPORTES_DE_VENTAS.titulo,
    ruta: RUTA_DE_REPORTES,
    icono: ChartColumn,
    seccion: 'reportes',
    algunPermiso: ['reportes-de-ventas.ver', 'reportes-de-cartera.ver', 'auditoria.ver'].map(permisoDe),
  },
  {
    titulo: VENTANAS_DE_REPORTES_DE_VENTAS.auditoria,
    ruta: `${RUTA_DE_REPORTES}/auditoria`,
    icono: ShieldCheck,
    seccion: 'reportes',
    permiso: permisoDe('auditoria.ver'),
  },
];

/** Una ruta por reporte, cada una con su permiso; todas usan la misma página. */
export const RUTAS_DE_REPORTES_DE_VENTAS: RouteRecordRaw[] = [
  {
    path: RUTA_DE_REPORTES,
    name: 'cuentas-por-cobrar.reportes-de-ventas',
    component: () => import('./paginas/ReportesDeVentas.vue'),
    meta: { titulo: VENTANAS_DE_REPORTES_DE_VENTAS.titulo },
  },
  ...DEFINICIONES_DE_REPORTES.map(({ clave, titulo, permisos, requiereModulo }): RouteRecordRaw => ({
    path: `${RUTA_DE_REPORTES}/${clave}`,
    name: `cuentas-por-cobrar.reportes-de-ventas.${clave}`,
    component: () => import('./paginas/ReporteDeVentas.vue'),
    props: { reporte: clave },
    // El último es el más específico (ventas de control pide además ver-control).
    meta: { permiso: permisoDe(permisos.at(-1)!), requiereModulo, titulo },
  })),
];
