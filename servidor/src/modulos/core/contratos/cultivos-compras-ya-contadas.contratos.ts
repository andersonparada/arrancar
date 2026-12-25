/** Eventos de las compras «ya contadas» en un saldo inicial (CU-5g). Dinero en centavos enteros. */

export interface DatosDeCompraYaContada {
  empresaId: string;
  localidadId: string;
  cicloId: string;
  compraYaContadaId: string;
  /** La compra del Libro de compras. */
  origenDocumentoId: string;
  lineaDeDocumentoId: string;
  documento: string;
  conceptoDeGastoId: string;
  /** La emisión de la compra, sin mover. */
  fechaDelOrigen: string;
  montoCentavos: number;
  /** `montoCentavos − ivaNoAcreditableCentavos`. */
  baseCentavos: number;
  ivaNoAcreditableCentavos: number;
}

declare module '../../core/eventos/bus-eventos.js' {
  interface EventosDominio {
    'cultivos.compra_ya_contada': DatosDeCompraYaContada;
    /** Se deshizo la marca: compensa a `compra_ya_contada`; `fecha` es la de la anulación. */
    'cultivos.compra_ya_contada_anulada': DatosDeCompraYaContada & { fecha: string };
  }
}
