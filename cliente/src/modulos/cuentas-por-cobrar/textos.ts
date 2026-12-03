/** Nombres de las ventanas y del menú del módulo Ventas y cobros. */
import type { Confirmacion, TipoDeMovimiento } from './servicios/tipos-de-caja';

export const NOMBRE_CUENTAS_POR_COBRAR = 'Ventas y cobros';

export const VENTANAS_CUENTAS_POR_COBRAR = {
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
