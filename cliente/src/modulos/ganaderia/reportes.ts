import { conEspeciesQue } from './disponibilidad-por-especie';
import {
  Baby,
  BarChart3,
  Boxes,
  ClipboardCheck,
  FileCheck,
  Handshake,
  Milk,
  Scale,
  ShieldAlert,
  Skull,
  Sprout,
  Syringe,
  Truck,
} from 'lucide-vue-next';
import type { Component } from 'vue';
import type { RouteRecordRaw } from 'vue-router';
import type { EntradaMenu } from '@/modulos/core/tipos';
import { DEFINICIONES_DE_REPORTES, type ClaveDeReporte } from './composables/reportes/definiciones-de-reportes';

const ICONOS: Record<ClaveDeReporte, Component> = {
  movimientoDelHato: BarChart3,
  existencias: Boxes,
  conteo: ClipboardCheck,
  mortalidad: Skull,
  cargaAnimal: Sprout,
  ganadoAjeno: Handshake,
  gananciaDePeso: Scale,
  indicadores: Baby,
  guias: Truck,
  comprasYVentas: FileCheck,
  bajas: ShieldAlert,
  retiros: Syringe,
  balanceDeLeche: Milk,
};

/** Los reportes que solo sirven con especies de cierto rasgo. */
const RASGO_DEL_REPORTE: Partial<Record<ClaveDeReporte, Parameters<typeof conEspeciesQue>[0]>> = {
  balanceDeLeche: 'ordeno',
  indicadores: 'reproduccion',
  cargaAnimal: 'pastoreo',
};

const soloCon = (clave: ClaveDeReporte): Pick<EntradaMenu, 'disponible'> => {
  const rasgo = RASGO_DEL_REPORTE[clave];
  return rasgo ? { disponible: conEspeciesQue(rasgo) } : {};
};

/** Los reportes de §13 en la sección Reportes del menú; todos se ven con `reportes.ver`. */
export const ENTRADAS_DE_REPORTES: EntradaMenu[] = DEFINICIONES_DE_REPORTES.map((definicion) => ({
  titulo: definicion.titulo,
  ruta: `/ganaderia/reportes/${definicion.ruta}`,
  icono: ICONOS[definicion.clave],
  seccion: 'reportes',
  permiso: 'ganaderia.reportes.ver',
  ...soloCon(definicion.clave),
}));

/** Una sola página arma cualquier reporte según la dirección; el kárdex es de un animal y se abre desde su ficha. */
export const RUTAS_DE_REPORTES: RouteRecordRaw[] = [
  {
    path: '/ganaderia/reportes/kardex/:animalId',
    name: 'ganaderia.reportes.kardex',
    component: () => import('./paginas/KardexDelAnimal.vue'),
    props: true,
    meta: { permiso: 'ganaderia.reportes.ver', titulo: 'Kárdex del animal' },
  },
  {
    path: '/ganaderia/reportes/:ruta',
    name: 'ganaderia.reportes',
    component: () => import('./paginas/ReporteDeGanaderia.vue'),
    props: true,
    meta: { permiso: 'ganaderia.reportes.ver', titulo: 'Reportes de Ganadería' },
  },
];
