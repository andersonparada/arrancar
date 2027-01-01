import { ChartColumn, ClipboardList } from 'lucide-vue-next';
import type { DefinicionModuloCliente } from '@/modulos/core/tipos';
import { NOMBRE_COMPRAS, VENTANAS_COMPRAS } from './textos';
// generador: importaciones

/** Rutas y menú del módulo Órdenes de compra. Un grupo sin opciones no se muestra. */
export const moduloCompras: DefinicionModuloCliente = {
  clave: 'compras',
  rutas: [
    {
      path: '/compras/ordenes',
      name: 'compras.ordenes',
      component: () => import('./paginas/ListaDeOrdenes.vue'),
      meta: { permiso: 'compras.ordenes.ver', titulo: VENTANAS_COMPRAS.ordenes.titulo },
    },
    {
      path: '/compras/ordenes/nueva',
      name: 'compras.ordenes.nueva',
      component: () => import('./paginas/FormularioDeOrden.vue'),
      meta: { permiso: 'compras.ordenes.crear', titulo: VENTANAS_COMPRAS.ordenes.nuevo },
    },
    {
      path: '/compras/ordenes/:ordenId',
      name: 'compras.ordenes.ficha',
      component: () => import('./paginas/FichaDeOrden.vue'),
      props: true,
      meta: { permiso: 'compras.ordenes.ver', titulo: VENTANAS_COMPRAS.ordenes.titulo },
    },
    {
      path: '/compras/ordenes/:ordenId/editar',
      name: 'compras.ordenes.editar',
      component: () => import('./paginas/FormularioDeOrden.vue'),
      props: true,
      meta: { permiso: 'compras.ordenes.editar', titulo: VENTANAS_COMPRAS.ordenes.editar },
    },
    {
      path: '/compras/ordenes/:ordenId/recibir',
      name: 'compras.ordenes.recibir',
      component: () => import('./paginas/RecibirOrden.vue'),
      props: true,
      meta: { permiso: 'compras.recepciones.crear', titulo: VENTANAS_COMPRAS.ordenes.recibir },
    },
    {
      path: '/compras/ordenes/:ordenId/facturar',
      name: 'compras.ordenes.facturar',
      component: () => import('./paginas/LigarFactura.vue'),
      props: true,
      meta: { permiso: 'compras.facturas.ligar', titulo: VENTANAS_COMPRAS.ordenes.facturar },
    },
    {
      path: '/compras/reportes',
      name: 'compras.reportes',
      component: () => import('./paginas/ReportesDeCompras.vue'),
      meta: { permiso: 'compras.reportes.ver', titulo: VENTANAS_COMPRAS.reportes.titulo },
    },
    // generador: rutas
  ],
  menu: [
    {
      clave: 'compras',
      titulo: NOMBRE_COMPRAS,
      icono: ClipboardList,
      entradas: [
        {
          titulo: VENTANAS_COMPRAS.ordenes.titulo,
          ruta: '/compras/ordenes',
          icono: ClipboardList,
          seccion: 'operacion',
          permiso: 'compras.ordenes.ver',
          destacada: 1,
        },
        {
          titulo: VENTANAS_COMPRAS.reportes.titulo,
          ruta: '/compras/reportes',
          icono: ChartColumn,
          seccion: 'reportes',
          permiso: 'compras.reportes.ver',
        },
        // generador: menu
      ],
    },
  ],
};
