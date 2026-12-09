import type { EntradaParaRepartir } from '../../dominio/rebaja.js';

/** Una entrada de producción vigente con el módulo y el documento (la cosecha) que la ordenaron. */
export interface EntradaDeProduccionDeOrigen extends EntradaParaRepartir {
  documentoId: string;
  moduloDeOrigen: string;
  documentoDeOrigenId: string;
}

/** Lo que las órdenes de producción preguntan al kardex. La RLS limita lo que se ve a las bodegas del operador. */
export interface ConsultasDeProduccion {
  /**
   * Los movimientos de entrada **vigentes** de esos documentos `entrada_de_produccion`. Los documentos que no existen,
   * están anulados, son de otra clase o están en una bodega que el operador no ve, no aportan movimientos.
   */
  entradasDeProduccion(documentoIds: readonly string[]): Promise<EntradaDeProduccionDeOrigen[]>;
}
