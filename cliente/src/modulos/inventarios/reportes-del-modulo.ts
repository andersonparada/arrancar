import {
  BookOpen,
  CheckCheck,
  ClipboardList,
  ClipboardMinus,
  FileCheck,
  Flame,
  Hourglass,
  PackageX,
  Truck,
  Repeat,
  Scale,
  ScrollText,
} from 'lucide-vue-next';
import type { Component } from 'vue';
import type { RouteRecordRaw } from 'vue-router';
import type { EntradaMenu } from '@/modulos/core/tipos';
import { DEFINICIONES_DE_REPORTES, type ClaveDeReporte } from './composables/reportes/definiciones-de-reportes';

const ICONOS: Record<ClaveDeReporte, Component> = {
  kardex: ScrollText,
  existenciasValuadas: Scale,
  semestral: FileCheck,
  libroDeInventarios: BookOpen,
  articulosPorVencer: Hourglass,
  rotacion: Repeat,
  consumosPorDestino: Flame,
  ajustesYFaltantes: ClipboardList,
  cuadreDelKardex: CheckCheck,
  recibidoSinFactura: Truck,
  consumidoSinFactura: PackageX,
  faltantesEnConteos: ClipboardMinus,
};

/** Los reportes de §13 y de INV-MERMA en la sección Reportes del menú; todos se ven con `reportes.ver`. */
export const ENTRADAS_DE_REPORTES: EntradaMenu[] = DEFINICIONES_DE_REPORTES.map((definicion) => ({
  titulo: definicion.titulo,
  ruta: `/inventarios/reportes/${definicion.ruta}`,
  icono: ICONOS[definicion.clave],
  seccion: 'reportes',
  permiso: 'inventarios.reportes.ver',
  requiereModulo: definicion.requiereModulo,
}));

/** Una sola página arma cualquier reporte según la dirección (`/inventarios/reportes/:ruta`). */
export const RUTAS_DE_REPORTES: RouteRecordRaw[] = [
  {
    path: '/inventarios/reportes/:ruta',
    name: 'inventarios.reportes',
    component: () => import('./paginas/ReporteDeInventarios.vue'),
    props: true,
    meta: { permiso: 'inventarios.reportes.ver', titulo: 'Reportes de Inventarios' },
  },
];
