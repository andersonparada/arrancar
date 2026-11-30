import { Wallet, ShoppingCart } from 'lucide-vue-next';
import type { DefinicionModuloCliente } from '@/modulos/core/tipos';
import { NOMBRE_CUENTAS_POR_COBRAR, VENTANAS_CUENTAS_POR_COBRAR } from './textos';
// generador: importaciones

/** Rutas y menú del módulo Ventas y cobros. Un grupo sin opciones no se muestra. */
export const moduloCuentasPorCobrar: DefinicionModuloCliente = {
  clave: 'cuentas-por-cobrar',
  rutas: [
    {
      path: '/cuentas-por-cobrar/caja',
      name: 'cuentas-por-cobrar.caja',
      component: () => import('./paginas/CajaDelTurno.vue'),
      meta: { permiso: 'cuentas-por-cobrar.turnos.ver', titulo: VENTANAS_CUENTAS_POR_COBRAR.caja.titulo },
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
          titulo: VENTANAS_CUENTAS_POR_COBRAR.caja.titulo,
          ruta: '/cuentas-por-cobrar/caja',
          icono: Wallet,
          seccion: 'operacion',
          permiso: 'cuentas-por-cobrar.turnos.ver',
        },
        // generador: menu
      ],
    },
  ],
};
