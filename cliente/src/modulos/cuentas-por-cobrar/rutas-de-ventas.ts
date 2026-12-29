import {
  CreditCard,
  FileCheck,
  FileText,
  ListOrdered,
  Receipt,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Store,
} from 'lucide-vue-next';
import type { RouteRecordRaw } from 'vue-router';
import type { EntradaMenu } from '@/modulos/core/tipos';
import { ENTRADA_DE_VENTAS_SIN_FACTURA, RUTA_DE_VENTAS_SIN_FACTURA } from './ventas-sin-factura-del-modulo';
import { RUTAS_DE_DEVOLUCIONES_DE_VENTA } from './rutas-de-devoluciones-de-venta';
import { VENTANAS_CUENTAS_POR_COBRAR } from './textos';

const PERMISO_DE_FUNCIONES = 'cuentas-por-cobrar.funciones.configurar';
/** Vender con factura anota en el Libro de ventas y en la cartera: sin ellos no se ofrece. */
const CON_FACTURA = {
  permiso: 'cuentas-por-cobrar.ventas.crear',
  ademasPermisos: ['cuentas-por-cobrar.dte.transcribir'],
  requiereModulo: 'libro-de-ventas',
  requiereFuncion: 'cuentas-por-cobrar.funciones.cartera',
};

/** Las rutas de funciones, mostrador y catálogos de venta (medios, conceptos, productos, formas, numeraciones, controles). */
export const RUTAS_DE_VENTAS: RouteRecordRaw[] = [
  {
    path: '/cuentas-por-cobrar/funciones',
    name: 'cuentas-por-cobrar.funciones',
    component: () => import('./paginas/FuncionesDeVentas.vue'),
    meta: { permiso: PERMISO_DE_FUNCIONES, titulo: VENTANAS_CUENTAS_POR_COBRAR.funciones.titulo },
  },
  {
    path: '/ventas-y-cobros/mostrador',
    name: 'cuentas-por-cobrar.mostrador',
    component: () => import('./paginas/MostradorDeVenta.vue'),
    meta: { permiso: 'cuentas-por-cobrar.ventas.crear', titulo: VENTANAS_CUENTAS_POR_COBRAR.mostrador.titulo },
  },
  {
    path: '/ventas-y-cobros/venta-con-factura',
    name: 'cuentas-por-cobrar.venta-con-factura',
    component: () => import('./paginas/VentaConFactura.vue'),
    meta: { ...CON_FACTURA, titulo: VENTANAS_CUENTAS_POR_COBRAR.ventaConFactura.titulo },
  },
  RUTA_DE_VENTAS_SIN_FACTURA,
  {
    path: '/ventas-y-cobros/ventas',
    name: 'cuentas-por-cobrar.ventas',
    component: () => import('./paginas/ListaDeVentas.vue'),
    meta: { permiso: 'cuentas-por-cobrar.ventas.ver', titulo: VENTANAS_CUENTAS_POR_COBRAR.ventas.titulo },
  },
  {
    path: '/ventas-y-cobros/ventas/:ventaId',
    name: 'cuentas-por-cobrar.venta',
    component: () => import('./paginas/FichaDeVenta.vue'),
    props: ({ params }) => ({ ventaId: String(params.ventaId) }),
    meta: { permiso: 'cuentas-por-cobrar.ventas.ver', titulo: VENTANAS_CUENTAS_POR_COBRAR.venta.ficha },
  },
  ...RUTAS_DE_DEVOLUCIONES_DE_VENTA,
  {
    path: '/cuentas-por-cobrar/medios-de-pago',
    name: 'cuentas-por-cobrar.medios-de-pago',
    component: () => import('./paginas/ListaDeMediosDePago.vue'),
    meta: {
      permiso: 'cuentas-por-cobrar.medios-de-pago.ver',
      titulo: VENTANAS_CUENTAS_POR_COBRAR.mediosDePago.titulo,
    },
  },
  {
    path: '/cuentas-por-cobrar/conceptos-de-caja',
    name: 'cuentas-por-cobrar.conceptos-de-caja',
    component: () => import('./paginas/ListaDeConceptosDeCaja.vue'),
    meta: {
      permiso: 'cuentas-por-cobrar.conceptos-de-caja.ver',
      titulo: VENTANAS_CUENTAS_POR_COBRAR.conceptosDeCaja.titulo,
    },
  },
  {
    path: '/cuentas-por-cobrar/productos',
    name: 'cuentas-por-cobrar.productos',
    component: () => import('./paginas/ListaDeProductos.vue'),
    meta: { permiso: 'cuentas-por-cobrar.productos.ver', titulo: VENTANAS_CUENTAS_POR_COBRAR.productos.titulo },
  },
  {
    path: '/cuentas-por-cobrar/productos/nuevo',
    name: 'cuentas-por-cobrar.productos.nuevo',
    component: () => import('./paginas/FormularioDeProducto.vue'),
    meta: { permiso: 'cuentas-por-cobrar.productos.crear', titulo: VENTANAS_CUENTAS_POR_COBRAR.productos.nuevo },
  },
  {
    path: '/cuentas-por-cobrar/productos/:productoId',
    name: 'cuentas-por-cobrar.productos.ficha',
    component: () => import('./paginas/FichaDeProducto.vue'),
    props: true,
    meta: { permiso: 'cuentas-por-cobrar.productos.ver', titulo: VENTANAS_CUENTAS_POR_COBRAR.productos.titulo },
  },
  {
    path: '/cuentas-por-cobrar/productos/:productoId/editar',
    name: 'cuentas-por-cobrar.productos.editar',
    component: () => import('./paginas/FormularioDeProducto.vue'),
    props: true,
    meta: { permiso: 'cuentas-por-cobrar.productos.editar', titulo: VENTANAS_CUENTAS_POR_COBRAR.productos.editar },
  },
  {
    path: '/cuentas-por-cobrar/formas',
    name: 'cuentas-por-cobrar.formas',
    component: () => import('./paginas/ListaDeFormas.vue'),
    meta: { permiso: 'cuentas-por-cobrar.formas.ver', titulo: VENTANAS_CUENTAS_POR_COBRAR.formas.titulo },
  },
  {
    path: '/cuentas-por-cobrar/numeraciones',
    name: 'cuentas-por-cobrar.numeraciones',
    component: () => import('./paginas/ListaDeNumeraciones.vue'),
    meta: { permiso: 'cuentas-por-cobrar.numeraciones.ver', titulo: VENTANAS_CUENTAS_POR_COBRAR.numeraciones.titulo },
  },
  {
    path: '/cuentas-por-cobrar/controles',
    name: 'cuentas-por-cobrar.controles',
    component: () => import('./paginas/ControlesDeVentas.vue'),
    meta: {
      permiso: 'cuentas-por-cobrar.controles.configurar',
      titulo: VENTANAS_CUENTAS_POR_COBRAR.controles.titulo,
    },
  },
];

/** Sus entradas del menú. */
export const ENTRADAS_DE_VENTAS: EntradaMenu[] = [
  {
    titulo: VENTANAS_CUENTAS_POR_COBRAR.funciones.titulo,
    ruta: '/cuentas-por-cobrar/funciones',
    icono: SlidersHorizontal,
    seccion: 'administracion',
    permiso: PERMISO_DE_FUNCIONES,
  },
  {
    titulo: VENTANAS_CUENTAS_POR_COBRAR.mostrador.titulo,
    ruta: '/ventas-y-cobros/mostrador',
    destacada: 1,
    icono: Store,
    seccion: 'operacion',
    permiso: 'cuentas-por-cobrar.ventas.crear',
  },
  {
    titulo: VENTANAS_CUENTAS_POR_COBRAR.ventaConFactura.titulo,
    ruta: '/ventas-y-cobros/venta-con-factura',
    icono: FileCheck,
    seccion: 'operacion',
    ...CON_FACTURA,
  },
  ENTRADA_DE_VENTAS_SIN_FACTURA,
  {
    titulo: VENTANAS_CUENTAS_POR_COBRAR.ventas.titulo,
    ruta: '/ventas-y-cobros/ventas',
    icono: Search,
    seccion: 'operacion',
    permiso: 'cuentas-por-cobrar.ventas.ver',
  },
  {
    titulo: VENTANAS_CUENTAS_POR_COBRAR.mediosDePago.titulo,
    ruta: '/cuentas-por-cobrar/medios-de-pago',
    icono: CreditCard,
    seccion: 'administracion',
    permiso: 'cuentas-por-cobrar.medios-de-pago.ver',
  },
  {
    titulo: VENTANAS_CUENTAS_POR_COBRAR.conceptosDeCaja.titulo,
    ruta: '/cuentas-por-cobrar/conceptos-de-caja',
    icono: Receipt,
    seccion: 'administracion',
    permiso: 'cuentas-por-cobrar.conceptos-de-caja.ver',
  },
  {
    titulo: VENTANAS_CUENTAS_POR_COBRAR.productos.titulo,
    ruta: '/cuentas-por-cobrar/productos',
    icono: ShoppingBag,
    seccion: 'administracion',
    permiso: 'cuentas-por-cobrar.productos.ver',
  },
  {
    titulo: VENTANAS_CUENTAS_POR_COBRAR.formas.titulo,
    ruta: '/cuentas-por-cobrar/formas',
    icono: FileText,
    seccion: 'administracion',
    permiso: 'cuentas-por-cobrar.formas.ver',
  },
  {
    titulo: VENTANAS_CUENTAS_POR_COBRAR.numeraciones.titulo,
    ruta: '/cuentas-por-cobrar/numeraciones',
    icono: ListOrdered,
    seccion: 'administracion',
    permiso: 'cuentas-por-cobrar.numeraciones.ver',
  },
  {
    titulo: VENTANAS_CUENTAS_POR_COBRAR.controles.titulo,
    ruta: '/cuentas-por-cobrar/controles',
    icono: SlidersHorizontal,
    seccion: 'administracion',
    permiso: 'cuentas-por-cobrar.controles.configurar',
  },
];
