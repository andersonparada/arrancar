/** Lo que Libro de compras publica sobre el inventario de sus líneas (CT-INV). El dinero va en centavos enteros. */

/**
 * Por qué se aparta una compra: su costo ya está contado en los saldos iniciales (va a la transitoria) o es un gasto.
 */
export const CAUSAS_DE_DESCARTE_DE_COMPRA = ['saldos_iniciales', 'gasto'] as const;
export type CausaDeDescarteDeCompra = (typeof CAUSAS_DE_DESCARTE_DE_COMPRA)[number];

/** La orden `libro-de-compras.cambiar_marca_de_inventario` que manda Inventarios. */
export interface OrdenDeCambioDeMarca {
  lineaId: string;
  documentoId: string;
  esInventario: boolean;
  motivo: string;
  /** La del descarte; al devolver, la del descarte que se deshace. */
  causaDelDescarte?: CausaDeDescarteDeCompra | null;
}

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
  /** El día del cambio; Contabilidad lo sube a la fecha de inicio de la empresa si es anterior. */
  fecha: string;
  /** En una nota de crédito, la emisión de la factura que corrige: dice si su ejercicio ya cerró. */
  emisionDeLaFacturaAfectada?: string | null;
  /**
   * En una nota, la factura del libro que corrige; nulo si es del sistema anterior; ausente en los eventos de antes de
   * CT-FI.
   */
  documentoAfectadoId?: string | null;
  /** La del descarte; al devolver, la del descarte que se deshace. Sin ella, la regla de siempre. */
  causaDelDescarte?: CausaDeDescarteDeCompra | null;
  /** Solo cuenta al descartar: falso si el costo de la línea había ido al gasto y no al puente. Sin dato, verdadero. */
  estabaEnElPuente?: boolean;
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

declare module './mediador.contratos.js' {
  interface OrdenesEntreModulos {
    /**
     * Inventarios rebaja el costo de lo recibido de un recibo porque llegó su factura (FAC-LLEGA); lo no recibido
     * entrará ya sin ese IVA. `fecha` es la de recepción de la factura. Rechaza una línea recibida a medias o apartada.
     */
    'inventarios.respaldar_recibo': {
      datos: {
        reciboId: string;
        facturaId: string;
        fecha: string;
        lineas: { lineaId: string; montoCentavos: number }[];
      };
      respuesta: { enBodegaCentavos: number; yaUsadoCentavos: number; sinRecibirCentavos: number };
    };
  }
}
