/** Lo que Libro de compras publica sobre el inventario de sus líneas (CT-INV). El dinero va en centavos enteros. */

/** `marca_de_inventario_cambiada`: el costo de la línea entra o sale del puente de compras de inventario. */
export interface DatosDeCambioDeMarca {
  empresaId: string;
  documentoId: string;
  lineaId: string;
  conceptoId: string;
  esNotaDeCredito: boolean;
  haciaElPuente: boolean;
  /** `total − IVA + IVA no acreditable`, lo que el kardex costea. */
  costoCentavos: number;
  /** La parte de `costoCentavos` que es IVA no acreditable (puede tener su propia cuenta). */
  ivaNoAcreditableCentavos: number;
  /** El día del cambio. */
  fecha: string;
  /** En una nota de crédito, la emisión de la factura que corrige: dice si su ejercicio ya cerró. */
  emisionDeLaFacturaAfectada?: string | null;
}

/** Desde la versión 3 de `documento_registrado`: el id de la línea, su marca y si su costo quedó en el puente. */
export interface InventarioDeLineaRegistrada {
  lineaId: string;
  esInventario: boolean;
  enPuenteDeInventario: boolean;
}

declare module '../eventos/bus-eventos.js' {
  interface EventosDominio {
    'libro-de-compras.marca_de_inventario_cambiada': DatosDeCambioDeMarca;
  }
}
