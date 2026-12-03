import {
  CreditCard,
  FileText,
  ListOrdered,
  Receipt,
  ShoppingBag,
  ShoppingCart,
  SlidersHorizontal,
  Store,
} from 'lucide-vue-next';
import type { DefinicionModuloCliente } from '@/modulos/core/tipos';
import { NOMBRE_CUENTAS_POR_COBRAR, VENTANAS_CUENTAS_POR_COBRAR } from './textos';
// generador: importaciones

const PERMISO_DE_FUNCIONES = 'cuentas-por-cobrar.funciones.configurar';

/** Rutas y menú del módulo Ventas y cobros. Un grupo sin opciones no se muestra. */
export const moduloCuentasPorCobrar: DefinicionModuloCliente = {
  clave: 'cuentas-por-cobrar',
  rutas: [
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
      path: '/ventas-y-cobros/ventas/:ventaId',
      name: 'cuentas-por-cobrar.venta',
      component: () => import('./paginas/FichaDeVenta.vue'),
      props: ({ params }) => ({ ventaId: String(params.ventaId) }),
      meta: { permiso: 'cuentas-por-cobrar.ventas.ver', titulo: VENTANAS_CUENTAS_POR_COBRAR.venta.ficha },
    },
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
    // generador: rutas
  ],
  menu: [
    {
      clave: 'cuentas-por-cobrar',
      titulo: NOMBRE_CUENTAS_POR_COBRAR,
      icono: ShoppingCart,
      entradas: [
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
          icono: Store,
          seccion: 'operacion',
          permiso: 'cuentas-por-cobrar.ventas.crear',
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
        // generador: menu
      ],
    },
  ],
};
