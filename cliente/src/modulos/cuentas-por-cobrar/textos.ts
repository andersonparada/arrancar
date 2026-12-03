/** Nombres de las ventanas y del menú del módulo Ventas y cobros. */

export const NOMBRE_CUENTAS_POR_COBRAR = 'Ventas y cobros';

export const VENTANAS_CUENTAS_POR_COBRAR = {
  funciones: { titulo: 'Funciones de Ventas y cobros' },
  mostrador: {
    titulo: 'Mostrador',
    descripcion: 'Venta de contado con comprobante de control.',
  },
  venta: { titulo: 'Venta', ficha: 'Comprobante de venta' },
  mediosDePago: {
    titulo: 'Medios de pago',
    descripcion: 'Los medios de pago de la empresa.',
    nuevo: 'Nuevo medio de pago',
    editar: 'Editar medio de pago',
  },
  conceptosDeCaja: {
    titulo: 'Conceptos de caja',
    descripcion: 'Los conceptos de caja de la empresa.',
    nuevo: 'Nuevo concepto de caja',
    editar: 'Editar concepto de caja',
  },
  productos: {
    titulo: 'Productos',
    descripcion: 'Los productos de la empresa.',
    nuevo: 'Nuevo producto',
    editar: 'Editar producto',
  },
  formas: {
    titulo: 'Formas de venta',
    descripcion: 'Cómo se documenta lo que se vende: comprobante, papel, numeración, cajas y usuarios.',
    nuevo: 'Nueva forma de venta',
    editar: 'Editar forma de venta',
  },
  numeraciones: {
    titulo: 'Numeraciones de control',
    descripcion: 'Los números de los comprobantes y recibos internos, sin saltos.',
    nuevo: 'Nueva numeración',
    editar: 'Editar numeración',
  },
  controles: {
    titulo: 'Controles de ventas y caja',
    descripcion: 'Los topes y las reglas que cuidan el dinero y las existencias.',
  },
  // generador: ventanas
} as const;
