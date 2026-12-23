import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { montoParaElPdf } from '../../../core/impresion/pdf/monto-del-pdf.js';
import type { LineaImprimible } from '../dto/impresion.dto.js';

/** Una fila de la boleta: qué es, de dónde sale la cifra y cuánto es. */
export interface FilaDeBoleta {
  descripcion: string;
  detalle: string;
  monto: string;
  /** Una línea menor bajo la fila: las fechas de un complemento. */
  nota?: string;
}

/** `110.0000` se lee `110.00`; los demás decimales se conservan. */
export const sinCerosDeSobra = (cifra: string): string => cifra.replace(/(\.\d\d)00$/, '$1');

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
