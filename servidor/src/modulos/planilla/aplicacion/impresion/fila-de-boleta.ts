import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { montoParaElPdf } from '../../../core/impresion/pdf/monto-del-pdf.js';
import type { LineaImprimible } from '../dto/impresion.dto.js';
import { explicarLinea, sinCerosDeSobra } from './explicacion-de-la-linea.js';

/** Una fila de la boleta: qué es, de dónde sale la cifra y cuánto es. */
export interface FilaDeBoleta {
  descripcion: string;
  detalle: string;
  monto: string;
  /** Una línea menor bajo la fila: las fechas de un complemento. */
  nota?: string;
}

export { sinCerosDeSobra };

function detalleDe(linea: LineaImprimible): string {
  if (linea.cantidad === null) return '';
  const cantidad = sinCerosDeSobra(linea.cantidad);
  return linea.valor === null ? cantidad : `${cantidad} × ${sinCerosDeSobra(linea.valor)}`;
}

/** La fila de una línea tal como sale en el recibo. */
export function filaDe(linea: LineaImprimible): FilaDeBoleta {
  return {
    descripcion: linea.nombreDelConcepto,
    detalle: detalleDe(linea),
    monto: montoParaElPdf(aCentavos(linea.monto ?? '0')),
  };
}

/** La fila de una línea en el recibo de pago: la multiplicación solo si da el importe, con su nota si no. */
export const filaDelRecibo = (linea: LineaImprimible, horasSemanales: string | null): FilaDeBoleta => ({
  ...filaDe(linea),
  ...explicarLinea(linea, horasSemanales),
});
