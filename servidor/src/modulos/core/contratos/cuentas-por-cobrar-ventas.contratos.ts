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

export {};
