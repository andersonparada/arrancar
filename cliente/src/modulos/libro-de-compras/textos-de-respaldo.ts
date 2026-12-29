/** Textos de «Ya me dieron la factura» (la factura que llega después de un recibo). */
export const FACTURA_DE_RECIBO = {
  boton: 'Ya me dieron la factura',
  titulo: 'Anotar la factura de este recibo',
  explicacion:
    'La factura queda como respaldo del recibo: no crea otra deuda ni otra compra. Debe estar a nombre y con el NIT de su empresa, y por el mismo total.',
  escogerDte: 'Facturas de la SAT por el mismo total',
  ayudaDte: 'Al escogerla se llenan los datos solos.',
  escribir: 'Escribir los datos a mano',
  revisar: 'Revisar',
  confirmar: 'Confirmar',
  sinCredito: 'Esta factura no da crédito fiscal: el IVA se queda en el costo. Solo queda como respaldo del recibo.',
  deudaIgual: 'La deuda y el pago del recibo no cambian.',
  hecho: 'Factura anotada. El recibo quedó con su respaldo.',
} as const;

export const AVISO_AL_ANULAR_LA_FACTURA =
  'El recibo vuelve a quedar sin factura y el costo vuelve a como estaba, con el IVA dentro.';
