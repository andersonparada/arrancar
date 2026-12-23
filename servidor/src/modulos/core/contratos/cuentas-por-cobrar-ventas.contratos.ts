/**
 * Eventos de las ventas de `cuentas-por-cobrar` (ver `docs/modulos/diseno-ventas-y-caja.md` §13.3), del momento en que se
 * confirma la operación. El dinero va en centavos enteros (quetzales). Todos llevan `empresaId` y `fecha`.
 */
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
      clienteId: string | null;
      totalCentavos: number;
      descuentoCentavos: number;
      inscrita: boolean;
      motivoDeControl: string | null;
      lineas: {
        productoId: string;
        tipo: string;
        claseFiscal: string;
        conceptoDeIngresoId: string | null;
        totalCentavos: number;
        esComponenteDeCombo: boolean;
      }[];
      pagos: { medioId: string; montoCentavos: number }[];
    };
    /** Se entregó un pedido: recién ahora es una venta; `fecha` es el día de la entrega. */
    'cuentas-por-cobrar.venta_entregada': {
      empresaId: string;
      fecha: string;
      ventaId: string;
      condicion: 'contado' | 'credito' | 'mixto';
      clienteId: string | null;
      totalCentavos: number;
      /** Lo cobrado al entregar; el anticipo ya se informó al registrarse. */
      pagos: { medioId: string; montoCentavos: number }[];
    };
    /** Se anuló un recibo de un cliente; `fecha` es el día de la anulación. */
    'cuentas-por-cobrar.cobro_anulado': {
      empresaId: string;
      fecha: string;
      cobroId: string;
      clienteId: string;
      montoCentavos: number;
    };
    /** Se anuló una venta; `fecha` es el día de la anulación. */
    'cuentas-por-cobrar.venta_anulada': {
      empresaId: string;
      fecha: string;
      ventaId: string;
      fechaDeLaVenta: string;
      clase: 'formal' | 'control';
      totalCentavos: number;
    };
  }
}

/** Una venta de control o formal, tal como la ve Ganadería al ligarla a una venta de ganado. */
export interface VentaDeCarteraEncontrada {
  ventaId: string;
  /** `AAAA-MM-DD`. */
  fecha: string;
  cliente: string;
  totalCentavos: number;
  moneda: string;
}

declare module './mediador.contratos.js' {
  interface OrdenesEntreModulos {
    /**
     * Busca una venta vigente por su número (el impreso o el correlativo) y su fecha, para ligarla a una venta de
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
