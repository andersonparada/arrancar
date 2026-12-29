import { ReceiptText } from 'lucide-vue-next';
import type { DefinicionModuloCliente } from '@/modulos/core/tipos';
import { NOMBRE_FACTURACION_FEL } from './textos';
// generador: importaciones

/** Rutas y menú del módulo Facturación electrónica. Un grupo sin opciones no se muestra. */
export const moduloFacturacionFel: DefinicionModuloCliente = {
  clave: 'facturacion-fel',
  rutas: [
    // generador: rutas
  ],
  menu: [
    {
      clave: 'facturacion-fel',
      titulo: NOMBRE_FACTURACION_FEL,
      icono: ReceiptText,
      entradas: [
        // generador: menu
      ],
    },
  ],
};
