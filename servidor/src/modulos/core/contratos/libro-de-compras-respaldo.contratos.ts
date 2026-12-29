/**
 * Lo que pasa cuando llega la factura de un recibo (FAC-LLEGA). `documentoId` es la factura. El dinero va en centavos.
 */
export interface DatosDeReciboRespaldado {
  empresaId: string;
  documentoId: string;
  reciboId: string;
  /** `AAAA-MM-DD`, la emisión del recibo: dice si el ejercicio de su gasto ya cerró. */
  fechaDelRecibo: string;
  /** El día en que se recibió la factura. */
  fecha: string;
  serie: string | null;
  numero: string;
  /** Las líneas que rebajan: su concepto, si su costo está en el puente de compras de inventario y el IVA. */
  lineas: { conceptoId: string; enPuente: boolean; ivaCentavos: number }[];
}

declare module '../eventos/bus-eventos.js' {
  interface EventosDominio {
    'libro-de-compras.recibo_respaldado': DatosDeReciboRespaldado;
  }
}

declare module './mediador.contratos.js' {
  interface AvisosEntreModulos {
    /**
     * Antes de sacarle el IVA al costo de las líneas de un recibo: quien ya las costeó (Cultivos, Ganadería) lanza su
     * error y no queda nada.
     */
    'libro-de-compras.recibo_por_respaldar': { reciboId: string; lineaIds: string[] };
    /** Al anular la factura de un recibo: Inventarios anula las rebajas que hizo con ella. */
    'libro-de-compras.respaldo_por_quitar': { facturaId: string; motivo: string; lineaIds: string[] };
  }
}
