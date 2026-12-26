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
  fondo_apertura_cobrada:
    'El banco ya pagó la apertura de este fondo: no se anula. Cierre el fondo y deposite el efectivo.',
  fondo_aumento_cobrado: 'El banco ya pagó este aumento: no se anula. Disminuya el fondo y deposite el efectivo.',
  fondo_usado:
    'Es dinero entregado a un fondo de Caja chica que ya tiene movimientos: no se anula. Para devolverlo, disminuya o cierre el fondo en Caja chica.',
  fondo_aumento_sin_saldo:
    'Es un aumento de un fondo de Caja chica: no se anula, porque el fondo quedaría sin monto o sin efectivo suficiente.',
  reposicion_cobrada: `${MARCADO}: su reposición de Caja chica no se anula. Si sobra dinero en el fondo, disminúyalo en Caja chica. ${DESMARQUE}`,
  reposicion_sin_efectivo:
    'Es una reposición de Caja chica: no se anula, porque el efectivo del fondo no alcanza para cubrir sus comprobantes. Revíselo en Caja chica.',
  deposito_de_caja:
    'Confirmó el depósito de una caja de Ventas y cobros: no se anula. Si el depósito está dos veces en Bancos, anule la nota que no confirmó ninguna caja.',
  pago_sustituto:
    'Es el pago que sustituyó a un cheque de apertura anulado. Para cambiarlo, deshaga primero la decisión en «Cheques de apertura anulados», de Cuentas por pagar.',
  retiro_de_planilla_liquidado: 'Es de un retiro de efectivo de Planilla ya liquidado: no se anula.',
  revisar_en_planilla:
    'Lo generó Planilla: aquí no se cambia. Si hay un error, pida a quien lleva la planilla que lo revise en Planilla.',
};

/** Con el módulo apagado, lo que no tiene nada que pedir a soporte: su texto ya dice que no se anula. */
export const SIN_PEDIR_A_SOPORTE: ReadonlySet<CasoDeOrigen> = new Set([
  'fondo_cerrado',
  'deposito_de_caja',
  'retiro_de_planilla_liquidado',
]);

/**
 * Con el módulo apagado, estos casos conservan su texto y agregan para qué pedir a soporte que lo active. Los que no
 * están aquí ni en `SIN_PEDIR_A_SOPORTE` solo llevan el aviso general.
 */
export const PARA_QUE_ACTIVAR: Partial<Record<CasoDeOrigen, string>> = {
  pago_cobrado: 'Para «Reaplicar»',
  retiro_cobrado: 'Para liquidarlo',
  retiro_cobrado_liquidado: 'Para reabrirlo',
  anticipo_cobrado: 'Para liquidarlo',
  anticipo_cobrado_liquidado: 'Para reabrirlo',
  fondo_disminucion: 'Para corregirla',
  fondo_apertura_cobrada: 'Para cerrar el fondo',
  fondo_aumento_cobrado: 'Para disminuir el fondo',
  fondo_usado: 'Para disminuirlo o cerrarlo',
  reposicion_cobrada: 'Para disminuir el fondo',
  fondo_aumento_sin_saldo: 'Para revisarlo',
  reposicion_sin_efectivo: 'Para revisarlo',
  pago_sustituto: 'Para deshacerla',
  revisar_en_planilla: 'Para revisarlo',
};
