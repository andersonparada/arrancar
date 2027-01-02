import type { FormaGuardada, SentidoDelPago, SituacionDePago } from './servicios/pagos.api';

/** Las palabras de «Compras ya pagadas», como las fijó el representante del usuario (LC-DP). */

export const NOMBRE_DE_COMPRAS_PAGADAS = 'Compras ya pagadas';

export const VARIABLE_DE_COMPRAS_PAGADAS = 'libro-de-compras.compras_pagadas.activas';
export const VARIABLE_DE_AL_CERRAR_EL_ANIO = 'libro-de-compras.compras_pagadas.al_cerrar_el_anio';

export const SITUACIONES: Record<SituacionDePago, string> = {
  le_deben: 'El proveedor le debe',
  pagada: 'Pagada',
  por_aclarar: 'Falta aclarar',
  sin_pagar: 'Sin pagar',
};

export const TONOS_DE_SITUACION: Record<SituacionDePago, 'campo' | 'trigo' | 'tierra'> = {
  le_deben: 'trigo',
  pagada: 'campo',
  por_aclarar: 'trigo',
  sin_pagar: 'tierra',
};

export const FORMAS: Record<FormaGuardada, string> = {
  banco: 'Banco de la empresa',
  contador: 'Lo asentó su contador',
  efectivo: 'Efectivo de la empresa',
  por_aclarar: 'No sé todavía',
  propietario: 'El dueño o un socio',
};

export const TEXTOS_DEL_PAGO = {
  tarjeta: '¿Ya se pagó?',
  yaSePago: 'Sí, ya se pagó',
  todaviaNo: 'Todavía no',
  todaviaNoAyuda: 'Después, desde la factura, pulse «Ya se pagó».',
  conQue: '¿Con qué se pagó?',
  antesDelPrimerConteo:
    'Se pagó antes de contar el dinero por primera vez. No baja del dinero guardado, porque ese conteo ya lo tomó en cuenta. Si en realidad se pagó después, corrija la fecha.',
  conQueDevolvieron: '¿A dónde volvió el dinero?',
  efectivo: 'Efectivo de la empresa',
  banco: 'Banco de la empresa',
  bancoAyuda: 'Cheque, transferencia o tarjeta de débito.',
  dueno: 'El dueño, con su dinero',
  duenoAyuda: 'Si la finca o el negocio no separa su dinero del dinero del dueño, elija esta.',
  socio: 'Un socio, con su dinero',
  socioAyuda: 'Queda como deuda de la empresa con el socio.',
  noSe: 'No sé todavía',
  noSeAyuda: 'Puede aclararlo después. Hay que hacerlo antes de cerrar el año.',
  noSePideMotivo: 'Puede aclararlo después. Si no, se pedirá un motivo al cerrar el año.',
  noSeSinContabilidad: 'Puede aclararlo después.',
  contador: 'Mi contador ya hizo la partida',
  contadorAyuda: 'No se hace otra partida. Escriba el motivo.',
  faltaTipoDePersona: 'Primero indique si la empresa es de una persona o es una sociedad.',
  queDia: '¿Qué día se pagó?',
  queDiaDevolvieron: '¿Qué día se lo devolvieron?',
  cuanto: '¿Cuánto se le entregó al proveedor?',
  yaLeRetuve: (monto: string) => `${monto}, ya le retuve`,
  noLeRetuve: (monto: string) => `${monto}, todo; no le retuve`,
  noLeRetuveAyuda: 'Aunque ya pagó todo, la empresa debe entregar esa retención a la SAT.',
  cualNoRetuvo: '¿Qué no le retuvo?',
  quienPaga: (monto: string) => `¿Quién paga los ${monto} que no se retuvieron?`,
  laEmpresa: 'La empresa',
  seLosCobro: 'Se los voy a cobrar al proveedor',
  medio: '¿Pagó por banco o en efectivo?',
  medioBanco: 'Por banco',
  medioEfectivo: 'En efectivo',
  movimiento: 'Elija el cheque o la transferencia con que se pagó.',
  movimientoDevolucion: 'Elija el crédito con que le devolvieron.',
  movimientoVacio: '¿No aparece? Búsquelo por número, beneficiario o monto. Anótelo solo si todavía no está anotado.',
  movimientoONoSe: 'Si no lo encuentra, elija «No sé todavía».',
  sinAccesoAlBanco: 'No tiene permiso para ver los movimientos del banco.',
  sinAccesoElijaNoSe: 'Elija «No sé todavía» y lo aclara quien sí los ve.',
  sinAccesoPidaAQuienVe: 'Pida que lo anote quien sí los ve.',
  movimientoQueYaTiene: 'El movimiento que ya tiene',
  noSeTrajo: 'No se pudieron traer los datos para anotar el pago. Revise su conexión y reintente.',
  bajaDelGuardado: 'Baja solo del dinero guardado. No anote otra salida.',
  entraAlGuardado: 'Entra solo al dinero guardado.',
  deDondeSalio: '¿De dónde salió?',
  delGuardado: 'Del dinero guardado',
  deLaCaja: 'De la caja de un turno',
  anoteEnElTurno: 'Anótelo también en ese turno.',
  sinPermisoAlPagar: 'No tiene permiso para sacar dinero guardado. Elija «No sé todavía» y lo aclara quien sí puede.',
  sinPermisoAlAclarar: 'No tiene permiso para sacar dinero guardado. Pida que lo aclare quien sí puede.',
  sinPermisoAlDevolver: 'Pida que lo anote quien lleva el dinero guardado.',
  salidaAMano: '¿Ya anuló la salida que anotó a mano?',
  salidaAManoSi: 'Sí, ya la anulé',
  salidaAManoNo: 'Todavía no',
  salidaAManoAnule: 'Anule esa salida en Dinero guardado y vuelva a «Corregir el pago». Así no se descuenta dos veces.',
  cerrarSinGuardar: 'Cerrar sin guardar',
  noSeBusco: 'No se pudo buscar. Revise su conexión y escriba de nuevo.',
  seMantieneElMovimiento: 'Se mantiene el movimiento que ya tiene',
  anotarElDebito: 'Anotar la transferencia o el débito',
  emitirElCheque: 'Emitir el cheque',
  anotarElCredito: 'Anotar el crédito',
  enOtraPestana: '(se abre en otra pestaña)',
  sinPartidaAMano: 'El pago ya queda en la contabilidad. No haga otra partida a mano.',
  otraMoneda: 'El tipo de cambio pudo variar. Elija «No sé todavía»; su contador termina de aclararla.',
  observacion: 'Nota (opcional)',
  dinero: '¿Qué pasó con ese dinero?',
  devuelto: 'Me lo devolvieron',
  pendiente: 'Todavía no me lo devuelven',
  nuncaSePago: 'Nunca se pagó',
  tanda: 'Conteste una vez para todas. Puede cambiarlo en cada factura.',
  tandaBanco: 'El cheque o la transferencia se elige en cada factura, no para varias a la vez.',
  tandaRetencion: 'Si no le retuvo a alguna, ábrala con «Abrir en el formulario».',
} as const;

export const ACCIONES_DEL_PAGO = {
  yaSePago: 'Ya se pagó',
  aclarar: 'Aclarar con qué se pagó',
  devolvio: 'Ya me lo devolvió',
  corregir: 'Corregir el pago',
  quitar: 'Quitar el pago',
} as const;

const DE_LA_DEVOLUCION = { corregir: 'Corregir la devolución', quitar: 'Quitar la devolución' } as const;

/** El nombre de la acción: corregir y quitar dicen si es un pago o una devolución. */
export const nombreDeLaAccion = (accion: keyof typeof ACCIONES_DEL_PAGO, sentido: SentidoDelPago): string =>
  sentido === 'devolucion' && (accion === 'corregir' || accion === 'quitar')
    ? DE_LA_DEVOLUCION[accion]
    : ACCIONES_DEL_PAGO[accion];

export const VENTANA_DE_COMPRAS_PAGADAS = {
  titulo: NOMBRE_DE_COMPRAS_PAGADAS,
  descripcion: 'Con qué y qué día se pagó cada compra, y lo que falta.',
  exportar: 'Exportar a Excel',
  imprimir: 'Imprimir',
  vacio: 'No hay compras con estos filtros',
  vacioAyuda: 'Cambie el mes o quite los filtros. Aquí aparecen las facturas registradas con «Compras ya pagadas».',
  total: 'Total de lo que se ve',
  todasLasFormas: 'Todas las formas',
  todasLasSituaciones: 'Todas las situaciones',
  todosLosUsuarios: 'Todos los usuarios',
  soloSinBancarizar: 'Solo efectivo sin bancarizar',
  mes: 'Mes',
  forma: 'Forma de pago',
  situacion: 'Situación',
  usuario: 'Quién lo anotó',
  columnas: ['Factura', 'Proveedor', 'Emitida', 'Pagada', 'Forma', 'Anotó', 'Total', 'Falta', 'Situación'],
} as const;

/** «Pagada · Efectivo de la empresa», para la tarjeta de la lista. */
export function textoDelPago({
  situacion,
  forma,
}: {
  situacion: SituacionDePago;
  forma: FormaGuardada | null;
}): string {
  return forma && situacion === 'pagada' ? `${SITUACIONES[situacion]} · ${FORMAS[forma]}` : SITUACIONES[situacion];
}
