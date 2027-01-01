import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { VentasSinFacturaDelCierre } from '../casos-uso/cierre/hallazgos-de-ventas-sin-factura.js';

export interface VentasSinFacturaDelMes {
  /** Nulo si no hay cuenta de «IVA pendiente de documentar»: no hay de qué avisar. */
  leer(operador: Operador, hasta: string): Promise<VentasSinFacturaDelCierre | null>;
}
