import {
  Boxes,
  ClipboardList,
  Columns2,
  FileSignature,
  Hammer,
  ListTree,
  MapPin,
  PackageOpen,
  ScrollText,
  TrendingDown,
  type LucideIcon,
} from 'lucide-vue-next';
import type { RouteRecordRaw } from 'vue-router';
import type { EntradaMenu } from '@/modulos/core/tipos';
import { DEFINICION_DE_RESPONSIVA, DEFINICIONES_DE_REPORTES } from './composables/reportes/definiciones';

const PERMISO = 'activos-fijos.reportes.ver';
const RUTA = '/activos-fijos/reportes';

const ICONOS: Record<string, LucideIcon> = {
  registro: ListTree,
  depreciacion: TrendingDown,
  cuadro: Columns2,
  movimientos: ScrollText,
  totalmenteDepreciados: ClipboardList,
  obras: Hammer,
  porUbicacion: MapPin,
  existencias: Boxes,
  enBodega: PackageOpen,
  responsiva: FileSignature,
};

const TODAS = [...DEFINICIONES_DE_REPORTES, DEFINICION_DE_RESPONSIVA];

/** Las entradas de la sección Reportes del menú de Activos fijos (aparte para que `modulo.ts` no crezca de más). */
export const ENTRADAS_DE_REPORTES: EntradaMenu[] = TODAS.map((definicion) => ({
  titulo: definicion.titulo,
  ruta: `${RUTA}/${definicion.ruta}`,
  icono: ICONOS[definicion.clave] ?? ScrollText,
  seccion: 'reportes',
  permiso: PERMISO,
}));

/** Un reporte genérico por definición; la responsiva se imprime y tiene su propia página. */
export const RUTAS_DE_REPORTES: RouteRecordRaw[] = [
  ...DEFINICIONES_DE_REPORTES.map((definicion): RouteRecordRaw => ({
    path: `${RUTA}/${definicion.ruta}`,
    name: `activos-fijos.reportes.${definicion.ruta}`,
    component: () => import('./paginas/ReporteDeActivos.vue'),
    props: { clave: definicion.clave },
    meta: { permiso: PERMISO, titulo: definicion.titulo },
  })),
  {
    path: `${RUTA}/${DEFINICION_DE_RESPONSIVA.ruta}`,
    name: 'activos-fijos.reportes.responsiva',
    component: () => import('./paginas/ResponsivaPorResponsable.vue'),
    meta: { permiso: PERMISO, titulo: DEFINICION_DE_RESPONSIVA.titulo },
  },
];
