import { PackageCheck, UtensilsCrossed } from 'lucide-vue-next';
import type { RouteRecordRaw } from 'vue-router';
import type { EntradaMenu } from '@/modulos/core/tipos';
import { VENTANAS_CUENTAS_POR_COBRAR as ventanas } from './textos';

const PERMISO_DEL_MENU = 'cuentas-por-cobrar.menus.ver';
const PERMISO_DE_LA_BANDEJA = 'cuentas-por-cobrar.ventas.ver';
/** La bandeja solo tiene sentido si la empresa controla existencias. */
const CON_EXISTENCIAS = {
  requiereModulo: 'inventarios',
  requiereFuncion: 'cuentas-por-cobrar.funciones.control_de_existencias',
};

/** El menú del día y la bandeja «Por descargar». */
export const RUTAS_DE_BANDEJAS: RouteRecordRaw[] = [
  {
    path: '/cuentas-por-cobrar/menus',
    name: 'cuentas-por-cobrar.menus',
    component: () => import('./paginas/MenuDelDia.vue'),
    meta: { permiso: PERMISO_DEL_MENU, titulo: ventanas.menus.titulo },
  },
  {
    path: '/cuentas-por-cobrar/por-descargar',
    name: 'cuentas-por-cobrar.por-descargar',
    component: () => import('./paginas/PorDescargar.vue'),
    meta: { permiso: PERMISO_DE_LA_BANDEJA, ...CON_EXISTENCIAS, titulo: ventanas.porDescargar.titulo },
  },
];

export const ENTRADAS_DE_BANDEJAS: EntradaMenu[] = [
  {
    titulo: ventanas.menus.titulo,
    ruta: '/cuentas-por-cobrar/menus',
    icono: UtensilsCrossed,
    seccion: 'operacion',
    permiso: PERMISO_DEL_MENU,
  },
  {
    titulo: ventanas.porDescargar.titulo,
    ruta: '/cuentas-por-cobrar/por-descargar',
    icono: PackageCheck,
    seccion: 'operacion',
    permiso: PERMISO_DE_LA_BANDEJA,
    ...CON_EXISTENCIAS,
  },
];
