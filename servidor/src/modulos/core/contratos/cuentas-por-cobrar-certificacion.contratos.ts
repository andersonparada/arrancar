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
    'cuentas-por-cobrar.venta_sin_factura_ajustada': {
      empresaId: string;
      ventaId: string;
      /** El último día del mes en que se entregó y quedó sin factura. */
      fecha: string;
      totalCentavos: number;
      /** El IVA del débito que falta documentar; cero sin régimen general y en lo exento. */
      ivaCentavos: number;
      /** Lo vendido sin ese IVA, por concepto de ingreso. */
      ingresos: { conceptoDeIngresoId: string | null; montoCentavos: number }[];
      /** Si ya se certificó o se anuló, el día en que el ajuste se deshace; `null` mientras sigue sin factura. */
      cerradaEl: string | null;
    };
    'cuentas-por-cobrar.venta_certificada': {
      empresaId: string;
      ventaId: string;
      /** La fecha de emisión de la factura. */
      fecha: string;
      fechaDeLaEntrega: string;
    };
  }
}

/** FEL C6 y C7: las cuentas de la venta que se certifica desde la venta y todavía no tiene factura. */
export const ROLES_DE_CERTIFICACION = [
  'ventas_por_certificar',
  'clientes_por_facturar',
  'tarjeta_por_liquidar',
  'iva_pendiente_de_documentar',
  'devoluciones_por_regularizar',
] as const;
