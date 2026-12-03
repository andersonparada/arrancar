import { ShoppingCart, SlidersHorizontal } from 'lucide-vue-next';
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
        // generador: menu
      ],
    },
  ],
};
