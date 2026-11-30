import { ShoppingCart } from 'lucide-vue-next';
import type { DefinicionModuloCliente } from '@/modulos/core/tipos';
import { entradasDeCobros, rutasDeCobros } from './cobros-del-modulo';
import { NOMBRE_CUENTAS_POR_COBRAR } from './textos';
// generador: importaciones

/** Rutas y menú del módulo Ventas y cobros. Un grupo sin opciones no se muestra. */
export const moduloCuentasPorCobrar: DefinicionModuloCliente = {
  clave: 'cuentas-por-cobrar',
  rutas: [
    ...rutasDeCobros,
    // generador: rutas
  ],
  menu: [
    {
      clave: 'cuentas-por-cobrar',
      titulo: NOMBRE_CUENTAS_POR_COBRAR,
      icono: ShoppingCart,
      entradas: [
        ...entradasDeCobros,
        // generador: menu
      ],
    },
  ],
};
