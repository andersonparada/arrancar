import { CalendarClock, FileSignature, History, Landmark, ListChecks, Ruler } from 'lucide-vue-next';
import type { Component } from 'vue';
import type { RouteRecordRaw } from 'vue-router';
import type { EntradaMenu } from '@/modulos/core/tipos';
import { DEFINICIONES_DE_REPORTES, permisoDeMenuDe } from './composables/reportes/definiciones-de-reportes';
import type { ClaveDeReporte } from './servicios/reportes.api';

const ICONOS: Record<ClaveDeReporte, Component> = {
  superficie: Ruler,
  historialDeUsos: History,
  contratos: FileSignature,
  calendarioDeRentas: CalendarClock,
  inmueblesYValores: Landmark,
  parcelasIncompletas: ListChecks,
};

const CLAVES = Object.keys(DEFINICIONES_DE_REPORTES) as ClaveDeReporte[];

/** Las entradas de la sección Reportes del menú de Parcelas. Cada una pide el permiso de su pantalla de origen. */
export const ENTRADAS_DE_REPORTES: EntradaMenu[] = CLAVES.map((clave) => ({
  titulo: DEFINICIONES_DE_REPORTES[clave].titulo,
  ruta: `/parcelas/reportes/${DEFINICIONES_DE_REPORTES[clave].ruta}`,
  icono: ICONOS[clave],
  seccion: 'reportes',
  permiso: permisoDeMenuDe(DEFINICIONES_DE_REPORTES[clave]),
}));

/** Una ruta por reporte; todas montan la misma página con la clave del reporte. */
export const RUTAS_DE_REPORTES: RouteRecordRaw[] = CLAVES.map((clave) => ({
  path: `/parcelas/reportes/${DEFINICIONES_DE_REPORTES[clave].ruta}`,
  name: `parcelas.reportes.${clave}`,
  component: () => import('./paginas/ReporteDeParcelas.vue'),
  props: { clave },
  meta: { permiso: permisoDeMenuDe(DEFINICIONES_DE_REPORTES[clave]), titulo: DEFINICIONES_DE_REPORTES[clave].titulo },
}));
