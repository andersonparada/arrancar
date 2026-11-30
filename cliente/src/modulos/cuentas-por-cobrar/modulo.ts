import { ShoppingCart, Store } from 'lucide-vue-next';
import type { DefinicionModuloCliente } from '@/modulos/core/tipos';
import { NOMBRE_CUENTAS_POR_COBRAR, VENTANAS_CUENTAS_POR_COBRAR } from './textos';
// generador: importaciones

/** Rutas y menú del módulo Ventas y cobros. Un grupo sin opciones no se muestra. */
export const moduloCuentasPorCobrar: DefinicionModuloCliente = {
  clave: 'cuentas-por-cobrar',
  rutas: [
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
    // generador: rutas
  ],
  menu: [
    {
      clave: 'cuentas-por-cobrar',
      titulo: NOMBRE_CUENTAS_POR_COBRAR,
      icono: ShoppingCart,
      entradas: [
        {
          titulo: VENTANAS_CUENTAS_POR_COBRAR.mostrador.titulo,
          ruta: '/ventas-y-cobros/mostrador',
          icono: Store,
          seccion: 'operacion',
          permiso: 'cuentas-por-cobrar.ventas.crear',
        },
        // generador: menu
      ],
    },
  ],
};
