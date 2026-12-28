import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { montoParaElPdf } from '../../../core/impresion/pdf/monto-del-pdf.js';
import type { LineaImprimible, ReciboImprimible } from '../dto/impresion.dto.js';
import { ddmmaaaa } from './marcas-del-impreso.js';

const quetzales = (centavos: number): string => `Q ${montoParaElPdf(centavos)}`;

/** Lo que un recibo posterior cobró del descuento de la línea, en centavos. */
const cobradoEn = (recibo: ReciboImprimible, descuentoId: string): number =>
  recibo.lineas
    .filter((linea) => linea.descuentoProgramadoId === descuentoId)
    .reduce((suma, linea) => suma + aCentavos(linea.monto ?? '0'), 0);

/** La nota de una línea cuyo saldo declarado cobró después otro recibo; vacía si ninguno cobró. */
function notasDeLaLinea(
  linea: LineaImprimible,
  posteriores: readonly ReciboImprimible[],
  escrita: (fecha: string) => string,
): string[] {
  const id = linea.descuentoProgramadoId;
  const pendiente = aCentavos(linea.pendienteNoDescontado ?? '0');
  if (id === null || pendiente <= 0) return [];
  const nombre = linea.nombreDelTercero ?? linea.nombreDelConcepto;
  return posteriores.flatMap((recibo) => {
    const cobrado = cobradoEn(recibo, id);
    if (cobrado <= 0) return [];
    return [
      `Saldo de ${nombre} no descontado en esta liquidación: ${quetzales(pendiente)}. De ese saldo, ${quetzales(cobrado)} ` +
        `se descontó en la liquidación de la relación terminada el ${escrita(recibo.periodoDesde)}, del mismo finiquito.`,
    ];
  });
}

/**
 * Con dos relaciones de la misma persona en un finiquito, la constancia de la primera declara el saldo que le quedó y dice
 * cuánto de él cobró la liquidación de la siguiente (PL-8f): así no parece que se debe dos veces.
 */
export const notasDelSaldoCobradoDespues = (
  recibo: ReciboImprimible,
  posteriores: readonly ReciboImprimible[],
  escrita: (fecha: string) => string = ddmmaaaa,
): string[] => recibo.lineas.flatMap((linea) => notasDeLaLinea(linea, posteriores, escrita));
