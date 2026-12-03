import { Wallet, ShoppingCart } from 'lucide-vue-next';
import type { DefinicionModuloCliente } from '@/modulos/core/tipos';
import { ENTRADAS_DE_CAJAS, RUTAS_DE_CAJAS } from './rutas-de-cajas';
import { ENTRADAS_DE_TURNOS, RUTAS_DE_TURNOS } from './rutas-de-turnos';
import { ENTRADAS_DE_VENTAS, RUTAS_DE_VENTAS } from './rutas-de-ventas';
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
    ...RUTAS_DE_VENTAS,
    ...RUTAS_DE_CAJAS,
    ...RUTAS_DE_TURNOS,
    // generador: rutas
  ],
  menu: [
    {
      clave: 'cuentas-por-cobrar',
      titulo: NOMBRE_CUENTAS_POR_COBRAR,
      icono: ShoppingCart,
      entradas: [
        ...ENTRADAS_DE_VENTAS,
        ...ENTRADAS_DE_TURNOS,
        ...ENTRADAS_DE_CAJAS,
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
