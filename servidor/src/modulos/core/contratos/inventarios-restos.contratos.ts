/**
 * El resto de una línea del libro que nunca se recibió (INV-5f, `docs/modulos/diseno-inventarios.md`): sale del puente
 * solo por su monto, sin quitarle la marca a la línea. El dinero va en centavos enteros.
 */

/** Qué pasó con el resto; decide las cuentas. `nota_de_credito` es la compensación con la nota que corrige la factura. */
export const CAUSAS_DE_RESTO = ['nota_de_credito', 'gasto', 'saldos_iniciales', 'sin_soporte'] as const;
export type CausaDeResto = (typeof CAUSAS_DE_RESTO)[number];

/** Una de las líneas de las que sale el monto: la de la factura o la de la nota. */
export interface LineaDeResto {
  documentoId: string;
  lineaId: string;
  conceptoId: string;
  esNotaDeCredito: boolean;
  /** Si su costo está en el puente de compras de inventario; si no, está en el gasto. */
  enPuente: boolean;
  /** La parte del monto que es IVA no acreditable de esta línea. */
  ivaNoAcreditableCentavos: number;
  /** En una nota, la factura del libro que corrige y su emisión. */
  documentoAfectadoId: string | null;
  emisionDeLaFacturaAfectada: string | null;
}

export interface DatosDeRestoDeCompra {
  empresaId: string;
  /** El id del resto: empareja la devolución con su descarte. */
  descarteId: string;
  causa: CausaDeResto;
  montoCentavos: number;
  fecha: string;
  /** La de la primera línea (la factura, salvo en el resto de una nota suelta). */
  documentoId: string;
  enPuente: boolean;
  /** Una línea; dos en la compensación: la de la factura y la de la nota, en ese orden. */
  lineas: LineaDeResto[];
}

declare module '../eventos/bus-eventos.js' {
  interface EventosDominio {
    'inventarios.resto_de_compra_descartado': DatosDeRestoDeCompra;
    'inventarios.resto_de_compra_devuelto': DatosDeRestoDeCompra;
  }
}
