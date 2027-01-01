/** Nombres de las ventanas y del menú del módulo Órdenes de compra. */

export const NOMBRE_COMPRAS = 'Órdenes de compra';

export const VENTANAS_COMPRAS = {
  ordenes: {
    titulo: 'Órdenes de compra',
    descripcion: 'Lo que ha pedido a sus proveedores.',
    nuevo: 'Pedir a un proveedor',
    editar: 'Corregir la orden',
    recibir: 'Anotar lo que llegó',
    facturar: 'Llegó la factura',
  },
  reportes: {
    titulo: 'Reportes de órdenes',
    descripcion: 'Lo que falta por llegar, lo atrasado y lo que no cuadra.',
  },
  // generador: ventanas
} as const;
