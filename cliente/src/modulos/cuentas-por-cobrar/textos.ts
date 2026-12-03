/** Nombres de las ventanas y del menú del módulo Ventas y cobros. */
import type { Confirmacion, TipoDeMovimiento } from './servicios/tipos-de-caja';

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
  caja: {
    titulo: 'Caja',
    descripcion: 'El turno de la caja: lo que se espera, los movimientos, el arqueo y el cierre.',
  },
  cajas: {
    titulo: 'Cajas',
    descripcion: 'Las cajas donde se cobra. Cada cajero ve solo las que se le asignaron.',
    nuevo: 'Nueva caja',
    editar: 'Editar caja',
  },
  turnos: {
    titulo: 'Turnos de caja',
    descripcion: 'Cada turno es el periodo en que una persona responde por el dinero de una caja.',
    abrir: 'Abrir turno',
  },
  // generador: ventanas
} as const;

export const ETIQUETA_DEL_MOVIMIENTO: Record<TipoDeMovimiento, string> = {
  ingreso: 'Ingreso',
  gasto: 'Gasto',
  compra_de_inventario: 'Compra de inventario',
  retiro: 'Retiro',
  deposito: 'Depósito al banco',
  traslado: 'Traslado a otra caja',
  abono_de_cartera: 'Abono de cliente',
  devolucion: 'Devolución',
};

export const ETIQUETA_DE_CONFIRMACION: Record<Confirmacion, string> = {
  no_aplica: '',
  en_transito: 'En tránsito',
  confirmado: 'Confirmado',
  rechazado: 'Rechazado',
};

export const ETIQUETA_DE_ORIGEN: Record<string, string> = {
  pago_de_venta: 'Cobros de ventas',
  ...ETIQUETA_DEL_MOVIMIENTO,
};

export const MAXIMO_DEL_MOTIVO = 300;
