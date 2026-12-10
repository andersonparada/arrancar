/**
 * Los textos de la forma de pago «Tarjeta de crédito», juntos para cotejarlos (diseño Bancos-tarjeta-CP, §4.6, P-2 b).
 * El que cita una ley lleva `pendienteDeCotejo` hasta que el contador coteje el reglamento del Decreto 20-2006.
 */
export const TEXTOS_DE_PAGO_CON_TARJETA = {
  /** Bajo el selector de la tarjeta. */
  ayudaDeLaTarjeta:
    'Registra un cargo en la tarjeta (sube lo que se debe al emisor) y da por pagadas las facturas. No sale dinero de las cuentas bancarias hasta que se pague la tarjeta.',
  /**
   * Antes de confirmar, si algún documento tiene retención. Condicional a propósito: el servidor no entrega por cargo
   * qué impuesto aplica, pero sí el neto que se carga (total menos retenciones). Manda a corregir ANTES de registrar,
   * porque el aviso del servidor llega cuando el pago ya está hecho (P-2 b, §4.6).
   */
  retencion: {
    texto: (cargo: string): string =>
      `Si alguna retención es de IVA, la practica el emisor de la tarjeta: corríjala en Libro de compras antes de registrar este pago, o la retención quedaría doble. El cargo en la tarjeta será ${cargo} y no el total de la factura; el estado de cuenta puede traer otro monto. Consulte a su contador.`,
    pendienteDeCotejo: true,
    cita: 'Decreto 20-2006, art. 2 y su reglamento (retención del emisor de la tarjeta)',
  },
  sinTarjetas: 'No hay tarjetas de crédito activas.',
} as const;
