import { ClipboardList } from 'lucide-vue-next';
import type { DefinicionModuloCliente } from '@/modulos/core/tipos';
import { NOMBRE_COMPRAS } from './textos';
// generador: importaciones

/** Rutas y menú del módulo Órdenes de compra. Un grupo sin opciones no se muestra. */
export const moduloCompras: DefinicionModuloCliente = {
  clave: 'compras',
  rutas: [
    // generador: rutas
  ],
  menu: [
    {
      clave: 'compras',
      titulo: NOMBRE_COMPRAS,
      icono: ClipboardList,
      entradas: [
        // generador: menu
      ],
    },
  ],
};
