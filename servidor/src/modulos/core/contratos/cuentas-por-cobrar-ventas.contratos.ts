import type { DestinoDelDineroDeUnCobro } from './cuentas-por-cobrar.contratos.js';

/**
 * Eventos de las ventas de `cuentas-por-cobrar` (ver `docs/modulos/diseno-ventas-y-caja.md` §13.3), del momento en que se
 * confirma la operación. El dinero va en centavos enteros (quetzales). Todos llevan `empresaId` y `fecha`.
 */
export interface PagoDeVentaEnEvento {
  medioId: string;
  montoCentavos: number;
  destinoDelDinero: DestinoDelDineroDeUnCobro;
  /**
   * El recibo que dejó el pago; nulo si la venta no pasa por la cartera. Con recibo, el dinero se cuenta solo en su
   * `cobro_registrado`, no otra vez en `venta_registrada` ni en `venta_entregada`.
   */
  cobroId: string | null;
  /** La nota que Bancos ya tenía de esta transferencia: su banco ya está cargado. */
  movimientoId?: string | null;
}

export interface LineaDeVentaEnEvento {
  tipo: string;
  claseFiscal: string;
  conceptoDeIngresoId: string | null;
  totalCentavos: number;
  esComponenteDeCombo: boolean;
}

declare module '../eventos/bus-eventos.js' {
  interface EventosDominio {
    /** Se registró una venta. `fecha` es la de la venta (la fecha real de entrega, si se retrofechó). */
    'cuentas-por-cobrar.venta_registrada': {
      empresaId: string;
      fecha: string;
      ventaId: string;
      clase: 'formal' | 'control';
      formaId: string;
      condicion: 'contado' | 'credito' | 'mixto';
      entrega: 'entregada' | 'pendiente';
      /** Se certifica desde la venta y aún no tiene factura (C6); ausente en todo lo demás. */
      pendienteDeCertificar?: boolean;
      clienteId: string | null;
      /** El cargo que dejó en la cartera; nulo de contado y en un pedido. */
      cargoId: string | null;
      totalCentavos: number;
      descuentoCentavos: number;
      inscrita: boolean;
      motivoDeControl: string | null;
      regimenIva: string | null;
      regimenIsr: string | null;
      lineas: (LineaDeVentaEnEvento & { productoId: string })[];
      pagos: PagoDeVentaEnEvento[];
    };
    /** Se entregó un pedido: recién ahora es una venta; `fecha` es el día de la entrega. */
    'cuentas-por-cobrar.venta_entregada': {
      empresaId: string;
      fecha: string;
      fechaDelPedido: string;
      ventaId: string;
      /** Como en `venta_registrada`. */
      pendienteDeCertificar?: boolean;
      clase: 'formal' | 'control';
      formaId: string;
      condicion: 'contado' | 'credito' | 'mixto';
      clienteId: string | null;
      inscrita: boolean;
      motivoDeControl: string | null;
      regimenIva: string | null;
      regimenIsr: string | null;
      totalCentavos: number;
      descuentoCentavos: number;
      cargoId: string | null;
      /** Lo que queda fiado después de la entrega. */
      porCobrarCentavos: number;
      /**
       * Lo que de cada recibo de anticipo se aplicó al cargo. Cada uno publica además su `saldo_a_favor_aplicado`:
       * quien lo contabilice lo hace por uno solo de los dos.
       */
      anticiposAplicados: { cobroId: string; montoCentavos: number }[];
      /** Lo cobrado al entregar; el anticipo ya se informó al registrarse. */
      pagos: PagoDeVentaEnEvento[];
      /** El costo es informativo (nulo si no salió de Inventarios): el costo lo contabiliza Inventarios. */
      lineas: (LineaDeVentaEnEvento & { costoCentavos: number | null })[];
    };
    /** Se anuló una venta; `fecha` es el día de la anulación. */
    'cuentas-por-cobrar.venta_anulada': {
      empresaId: string;
      fecha: string;
      ventaId: string;
      fechaDeLaVenta: string;
      clase: 'formal' | 'control';
      /** Nulos en la venta de mostrador y sin cargo en la cartera. */
      clienteId: string | null;
      cargoId: string | null;
      totalCentavos: number;
      /** Se anula sin haberse certificado; ausente en todo lo demás. */
      pendienteDeCertificar?: boolean;
      /** Si ya se había entregado, con el régimen con que quedó. */
      entregada: boolean;
      regimenIva: string | null;
      regimenIsr: string | null;
      /** Los recibos anulados con la venta (cada uno publica además su `cobro_anulado`). */
      recibosAnulados: string[];
      /**
       * Los pagos que no tenían recibo; un pago sale aquí o en `recibosAnulados`, nunca en los dos. Lo que se revierte de
       * un recibo sale de `aplicaciones` y `saldoAFavorCentavos` de su `cobro_anulado`, nunca de `esAnticipo`, que solo
       * dice cómo nació.
       */
      pagosSinRecibo: {
        medioId: string;
        montoCentavos: number;
        destinoDelDinero: DestinoDelDineroDeUnCobro;
        /** Venta sin caja: con qué se regresó (`efectivo`, `mismo_cheque`, `no_se_cobro`…). */
        devueltoCon?: string;
      }[];
    };
  }
}

/** Una venta de control o formal, tal como la ve Ganadería al ligarla a una venta de ganado. */
export interface VentaDeCarteraEncontrada {
  ventaId: string;
  /** Su factura en el Libro de ventas, si tiene. */
  facturaId: string | null;
  /** `AAAA-MM-DD`. */
  fecha: string;
  cliente: string;
  totalCentavos: number;
  moneda: string;
}

declare module './mediador.contratos.js' {
  interface OrdenesEntreModulos {
    /**
     * Busca una venta vigente por su número (el impreso, el correlativo o el id de la venta) y su fecha, para ligarla a una venta de
     * ganado de Ganadería. Responde `null` si no hay ninguna; no la marca ni la cambia.
     */
    'cuentas-por-cobrar.obtener_venta': {
      datos: { numero: string; fecha: string };
      respuesta: VentaDeCarteraEncontrada | null;
    };
  }
}

declare module './mediador.contratos.js' {
  interface AvisosEntreModulos {
    /**
     * Antes de anular una venta de control: dentro de su transacción, para que Ganadería marque «documento anulado» en
     * la venta de ganado ligada a ella. Su manejador es idempotente.
     */
    'cuentas-por-cobrar.venta_por_anular': { ventaId: string };
  }
}

export {};
