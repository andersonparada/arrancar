/**
 * Lo que `cuentas-por-cobrar` dice de las ventas que se certifican desde la venta, con dinero en centavos enteros
 * (`docs/modulos/planes-2026-12-28/FACTURA-ELECTRONICA.md` §8.8).
 */
import type { DestinoDelDineroDeUnCobro } from './cuentas-por-cobrar.contratos.js';

/** Un pago recibido en la venta, sin recibo. */
export interface CobradoEnLaVenta {
  montoCentavos: number;
  destinoDelDinero: DestinoDelDineroDeUnCobro;
  movimientoId?: string | null;
}

declare module '../eventos/bus-eventos.js' {
  interface EventosDominio {
    /**
     * La venta entregada y pendiente ya tiene factura. Deshace entera su partida pendiente y el ajuste de fin de mes;
     * la factura y el recibo se asientan con sus reglas de siempre.
     */
    'cuentas-por-cobrar.venta_certificada': {
      empresaId: string;
      ventaId: string;
      /** La fecha de emisión de la factura. */
      fecha: string;
      fechaDeLaEntrega: string;
    };
  }
}
