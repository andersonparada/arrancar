import type { FormaDePago } from './pagos.js';

/** Las leyendas del contador: el comprobante informa, no es un documento tributario. */
export const LEYENDA_DE_CONSTANCIAS = 'Las retenciones se documentan con su constancia.';
export const LEYENDA_DEL_COMPROBANTE = 'Este comprobante no es un documento tributario.';
export const LEYENDA_DEL_RECIBO = 'Este recibo no es un documento tributario.';

/** El pago en efectivo que no viene de un retiro (CXC-DG-G): así lo nombran el recibo y los reportes. */
export const ORIGEN_DEL_DINERO_GUARDADO = 'Del dinero guardado de las ventas';

const TITULOS: Record<FormaDePago, string> = {
  cheque: 'Comprobante de pago con cheque',
  nota_de_debito: 'Comprobante de pago con nota de débito',
  nota_ligada: 'Comprobante de pago con nota de débito',
  cuenta_de_apertura: 'Comprobante de aplicación a la cuenta de apertura',
  efectivo: 'Recibo de pago en efectivo',
  cheque_de_apertura: 'Comprobante de pago con cheque de apertura',
  tarjeta: 'Comprobante de pago con tarjeta de crédito',
  compensacion: 'Constancia de compensación',
};

/** El pago en efectivo no tiene cheque ni nota propios: el comprobante es el recibo que el proveedor firma. */
export const esReciboDeEfectivo = (forma: FormaDePago): boolean => forma === 'efectivo';

export const tituloDelComprobante = (forma: FormaDePago): string => TITULOS[forma];

/** Las constancias y que no es documento tributario; si salió del dinero guardado, también lo dice. */
export const leyendasDelComprobante = (forma: FormaDePago, delDineroGuardado = false): string[] => [
  ...(delDineroGuardado ? [`${ORIGEN_DEL_DINERO_GUARDADO}.`] : []),
  LEYENDA_DE_CONSTANCIAS,
  esReciboDeEfectivo(forma) ? LEYENDA_DEL_RECIBO : LEYENDA_DEL_COMPROBANTE,
];

/**
 * Los rótulos de las firmas: «Entregado por» (el custodio, en efectivo; si no, la empresa) y «Recibí conforme» de quien
 * recibe por el proveedor, con su DPI a mano (el DPI no se guarda).
 */
export function rotulosDeFirmas(forma: FormaDePago, delDineroGuardado = false): { entrega: string; recibe: string } {
  const hayCustodio = esReciboDeEfectivo(forma) && !delDineroGuardado;
  return {
    entrega: hayCustodio ? 'Entregado por (custodio)' : 'Entregado por (empresa)',
    recibe: 'Recibí conforme (nombre, DPI y firma de quien recibe por el proveedor)',
  };
}
