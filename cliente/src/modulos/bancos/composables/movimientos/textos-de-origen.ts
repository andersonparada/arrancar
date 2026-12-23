import type { CasoDeOrigen } from '../../servicios/movimientos.api';

const MARCADO = 'Ya está marcado en una conciliación';
const DESMARQUE = 'Si la marca es un error, desmárquelo en la conciliación.';

/** Lo que se dice, con el módulo activo, de lo generado por un módulo y que no se anula. Sin nombres ni montos. */
export const TEXTOS_DE_ORIGEN: Record<CasoDeOrigen, string> = {
  pago_cobrado: `${MARCADO}: su pago de Cuentas por pagar no se anula. Si la marca es un error, desmárquelo en la conciliación; si solo se equivocó de factura, use «Reaplicar».`,
  retiro_cobrado: `${MARCADO}: su retiro de efectivo no se anula. Deposite el efectivo que sobre y liquide el retiro en Cuentas por pagar. ${DESMARQUE}`,
  retiro_cobrado_liquidado: `${MARCADO} y su retiro de efectivo ya está liquidado: no se anula. Si la liquidación tiene un error, reabra el retiro en Cuentas por pagar. ${DESMARQUE}`,
  anticipo_cobrado: `${MARCADO}: su anticipo no se anula; se liquida en Cuentas por liquidar. ${DESMARQUE}`,
  anticipo_cobrado_liquidado: `${MARCADO} y su anticipo ya está liquidado: no se anula. Si la liquidación tiene un error, reabra el anticipo en Cuentas por liquidar. ${DESMARQUE}`,
  anticipo_con_gastos:
    'Es la entrega de un anticipo con gastos. Para anularlo, quite primero los gastos en Cuentas por liquidar.',
  anticipo_liquidado:
    'Es la entrega de un anticipo ya liquidado. Para anularlo, reábralo primero en Cuentas por liquidar.',
  fondo_no_asignado:
    'Lo generó Caja chica, en un fondo que usted no tiene asignado. Pida a quien lo lleva que lo revise en Caja chica.',
  fondo_cerrado: 'Es de un fondo de Caja chica ya cerrado: no se anula.',
  fondo_disminucion: 'Es una disminución de un fondo de Caja chica: no se anula. Se corrige desde Caja chica.',
  fondo_usado:
    'Es dinero entregado a un fondo de Caja chica que ya tiene movimientos: no se anula. Para devolverlo, disminuya o cierre el fondo en Caja chica.',
  fondo_aumento_sin_saldo:
    'Es un aumento de un fondo de Caja chica: no se anula, porque el fondo quedaría sin monto o sin efectivo suficiente.',
  reposicion_cobrada: `${MARCADO}: su reposición de Caja chica no se anula. Si sobra dinero en el fondo, disminúyalo en Caja chica. ${DESMARQUE}`,
  reposicion_sin_efectivo:
    'Es una reposición de Caja chica: no se anula, porque el efectivo del fondo no alcanza para cubrir sus comprobantes. Revíselo en Caja chica.',
};

/**
 * Lo que ya pagó el banco conserva su texto con el módulo apagado y agrega qué pedir a soporte. Los demás casos solo dicen
 * que lo activen.
 */
export const PARA_QUE_ACTIVAR: Partial<Record<CasoDeOrigen, string>> = {
  pago_cobrado: 'Para «Reaplicar»',
  retiro_cobrado: 'Para liquidarlo',
  retiro_cobrado_liquidado: 'Para reabrirlo',
  anticipo_cobrado: 'Para liquidarlo',
  anticipo_cobrado_liquidado: 'Para reabrirlo',
};
