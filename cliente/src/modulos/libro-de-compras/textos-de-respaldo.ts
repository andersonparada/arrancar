/** Textos de «Ya me dieron la factura» (la factura que llega después de un recibo). */
export const FACTURA_DE_RECIBO = {
  boton: 'Ya me dieron la factura',
  titulo: 'Anotar la factura de este recibo',
  explicacion:
    'La factura queda como respaldo del recibo: no crea otra deuda ni otra compra. Debe estar a nombre y con el NIT de su empresa, y por el total del recibo o de los recibos que escoja (se acepta hasta Q1.00 de redondeo).',
  escogerDte: 'Facturas de la SAT por ese total',
  ayudaDte: 'Al escogerla se llenan los datos solos.',
  escribir: 'Escribir los datos a mano',
  revisar: 'Revisar',
  confirmar: 'Confirmar',
  sinCredito: 'Esta factura no da crédito fiscal: el total queda como costo o gasto. Es el respaldo del recibo.',
  deudaIgual: 'La deuda y el pago del recibo no cambian.',
  deudaIgualDeVarios: 'La deuda y el pago de cada recibo no cambian.',
  otrosRecibos: 'Agregar otros recibos de este proveedor',
  todos: 'Marcar todos',
  primeros: 'Marcar los primeros 50 (el máximo por factura)',
  hecho: 'Factura anotada. El recibo quedó con su respaldo.',
} as const;

export const AVISO_AL_ANULAR_LA_FACTURA =
  'El recibo vuelve a quedar sin factura. Si la factura había dado crédito fiscal, ese IVA vuelve al costo.';

export const AVISO_AL_ANULAR_LA_FACTURA_DE_VARIOS =
  'Los recibos vuelven a quedar sin factura. Si la factura había dado crédito fiscal, ese IVA vuelve al costo.';
