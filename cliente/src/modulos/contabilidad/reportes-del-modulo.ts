import { BookText, BookType, Scale, ShieldCheck, Unlink, UserRoundSearch, Workflow } from 'lucide-vue-next';
import type { Component } from 'vue';
import type { RouteRecordRaw } from 'vue-router';
import type { EntradaMenu } from '@/modulos/core/tipos';
import { REPORTES_DE_CONTABILIDAD } from './textos';

type ClaveDeReporte = keyof typeof REPORTES_DE_CONTABILIDAD;

interface DefinicionDeReporte {
  clave: ClaveDeReporte;
  ruta: string;
  icono: Component;
  pagina: () => Promise<{ default: Component }>;
}

/** Los siete reportes de §12, en el orden del menú Reportes. Todos piden `contabilidad.reportes.ver`. */
const REPORTES: DefinicionDeReporte[] = [
  { clave: 'diario', ruta: 'diario', icono: BookText, pagina: () => import('./paginas/reportes/ReporteDelDiario.vue') },
  { clave: 'mayor', ruta: 'mayor', icono: BookType, pagina: () => import('./paginas/reportes/ReporteDelMayor.vue') },
  {
    clave: 'balance',
    ruta: 'balance-de-comprobacion',
    icono: Scale,
    pagina: () => import('./paginas/reportes/ReporteDelBalance.vue'),
  },
  {
    clave: 'auxiliar',
    ruta: 'auxiliar-por-tercero',
    icono: UserRoundSearch,
    pagina: () => import('./paginas/reportes/ReporteDelAuxiliar.vue'),
  },
  {
    clave: 'hechos',
    ruta: 'hechos-sin-partida',
    icono: Unlink,
    pagina: () => import('./paginas/reportes/ReporteDeHechos.vue'),
  },
  {
    clave: 'origenes',
    ruta: 'partidas-por-origen',
    icono: Workflow,
    pagina: () => import('./paginas/reportes/ReporteDeOrigenes.vue'),
  },
  {
    clave: 'cuadraturas',
    ruta: 'cuadraturas',
    icono: ShieldCheck,
    pagina: () => import('./paginas/reportes/ReporteDeCuadraturas.vue'),
  },
];

const PERMISO = 'contabilidad.reportes.ver';

export const ENTRADAS_DE_REPORTES: EntradaMenu[] = REPORTES.map((reporte) => ({
  titulo: REPORTES_DE_CONTABILIDAD[reporte.clave].titulo,
  ruta: `/contabilidad/reportes/${reporte.ruta}`,
  icono: reporte.icono,
  seccion: 'reportes',
  permiso: PERMISO,
}));

export const RUTAS_DE_REPORTES: RouteRecordRaw[] = REPORTES.map((reporte) => ({
  path: `/contabilidad/reportes/${reporte.ruta}`,
  name: `contabilidad.reportes.${reporte.clave}`,
  component: reporte.pagina,
  meta: { permiso: PERMISO, titulo: REPORTES_DE_CONTABILIDAD[reporte.clave].titulo },
}));
