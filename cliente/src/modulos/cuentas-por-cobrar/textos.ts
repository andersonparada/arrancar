/** Nombres de las ventanas y del menú del módulo Ventas y cobros. */

export const NOMBRE_CUENTAS_POR_COBRAR = 'Ventas y cobros';

export const VENTANAS_CUENTAS_POR_COBRAR = {
  mostrador: {
    titulo: 'Mostrador',
    descripcion: 'Venta de contado con comprobante de control.',
  },
  venta: { titulo: 'Venta', ficha: 'Comprobante de venta' },
  // generador: ventanas
} as const;
