import { Ban, CalendarClock, FileWarning, HandCoins, Hourglass, PiggyBank, Scale, ScrollText } from 'lucide-vue-next';
import type { Component } from 'vue';
import type { RouteRecordRaw } from 'vue-router';
import type { EntradaMenu } from '@/modulos/core/tipos';
import {
  DEFINICIONES_DE_CARTERA,
  type ClaveDeReporteDeCartera,
} from './composables/reportes-de-cartera/definiciones-de-cartera';

const PERMISO = 'cuentas-por-cobrar.reportes-de-cartera.ver';

const ICONOS: Record<ClaveDeReporteDeCartera, Component> = {
  antiguedad: Hourglass,
  'saldos-por-cliente': Scale,
  'estado-de-cuenta': ScrollText,
  'documentos-por-vencer': CalendarClock,
  'cobros-realizados': HandCoins,
  'saldos-a-favor': PiggyBank,
  castigos: Ban,
  'anticipos-de-servicio-vencidos': FileWarning,
};

/** Los reportes de cartera. No piden la función encendida: con la cartera apagada quedan de solo lectura. */
export const entradasDeReportesDeCartera: EntradaMenu[] = DEFINICIONES_DE_CARTERA.map(({ clave, titulo }) => ({
  titulo,
  ruta: `/cuentas-por-cobrar/reportes/${clave}`,
  icono: ICONOS[clave],
  seccion: 'reportes',
  permiso: PERMISO,
}));

/** Una sola página arma cualquiera de los reportes según la dirección. */
export const rutasDeReportesDeCartera: RouteRecordRaw[] = [
  {
    path: '/cuentas-por-cobrar/reportes/:reporte',
    name: 'cuentas-por-cobrar.reportes-de-cartera',
    component: () => import('./paginas/ReporteDeCartera.vue'),
    props: true,
    meta: { permiso: PERMISO, titulo: 'Reportes de cartera' },
  },
];
