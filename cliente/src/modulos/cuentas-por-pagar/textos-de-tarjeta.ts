import type { TextoLegal } from './textos-de-cheques-de-apertura';

/**
 * Los textos de la forma de pago «Tarjeta de crédito», juntos para cotejarlos (diseño Bancos-tarjeta-CP, §4.6, P-2 b).
 * El que cita una ley lleva `pendienteDeCotejo` hasta que el contador coteje el reglamento del Decreto 20-2006.
 */
export const TEXTOS_DE_PAGO_CON_TARJETA = {
  /** Bajo el selector de la tarjeta. */
  ayudaDeLaTarjeta:
    'Registra un cargo en la tarjeta (sube lo que se debe al emisor) y da por pagadas las facturas. No sale dinero de las cuentas bancarias hasta que se pague la tarjeta.',
  /**
   * Antes de confirmar, si algún documento tiene retención. Neutro a propósito: el servidor no entrega por cargo qué
   * impuesto aplica (IVA, ISR o factura especial), así que aquí no se adivina ni se pide quitar retenciones (P-2 b).
   */
  retencion: {
    texto:
      'Pagada con tarjeta, este pago no descuenta retenciones: el emisor de la tarjeta cobrará el total de la factura. Qué retención corresponde en cada factura lo confirma el servidor al registrar; no cambie ninguna retención ya registrada sin consultar a su contador.',
    pendienteDeCotejo: true,
    cita: 'Decreto 20-2006, art. 2 y su reglamento (retención del emisor de la tarjeta)',
  },
  sinTarjetas: 'No hay tarjetas de crédito activas.',
} as const satisfies Record<string, string | TextoLegal>;
