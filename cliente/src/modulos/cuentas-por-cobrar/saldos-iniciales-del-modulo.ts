import { ClipboardList } from 'lucide-vue-next';
import type { RouteRecordRaw } from 'vue-router';
import type { EntradaMenu } from '@/modulos/core/tipos';
import { VENTANAS_DE_SALDOS_INICIALES } from './textos-de-saldos-iniciales';

const PERMISO_DE_VER = 'cuentas-por-cobrar.saldos-iniciales.ver';
const CARTERA = 'cuentas-por-cobrar.funciones.cartera';

/** La carga inicial de la cartera. Con la cartera apagada lo cargado se consulta, sin opción en el menú. */
export const rutasDeSaldosIniciales: RouteRecordRaw[] = [
  {
    path: '/cuentas-por-cobrar/saldos-iniciales',
    name: 'cuentas-por-cobrar.saldos-iniciales',
    component: () => import('./paginas/SaldosInicialesDeClientes.vue'),
    meta: { permiso: PERMISO_DE_VER, titulo: VENTANAS_DE_SALDOS_INICIALES.titulo },
  },
  {
    path: '/cuentas-por-cobrar/saldos-iniciales/cuenta-de-apertura',
    name: 'cuentas-por-cobrar.apertura',
    component: () => import('./paginas/AplicarACuentaDeApertura.vue'),
    meta: {
      permiso: 'cuentas-por-cobrar.cobros.aplicar-a-apertura',
      requiereFuncion: CARTERA,
      titulo: VENTANAS_DE_SALDOS_INICIALES.apertura,
    },
  },
];

export const entradasDeSaldosIniciales: EntradaMenu[] = [
  {
    titulo: VENTANAS_DE_SALDOS_INICIALES.titulo,
    ruta: '/cuentas-por-cobrar/saldos-iniciales',
    icono: ClipboardList,
    seccion: 'administracion',
    permiso: PERMISO_DE_VER,
    requiereFuncion: CARTERA,
  },
];
