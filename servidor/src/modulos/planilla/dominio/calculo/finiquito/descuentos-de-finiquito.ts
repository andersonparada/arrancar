import { devengadoEnDineroDe } from '../bases.js';
import type { LineaCalculada } from '../salida.js';

const esDePrestacionAnual = ({ naturaleza }: LineaCalculada): boolean =>
  naturaleza === 'aguinaldo' || naturaleza === 'bono_14';

const esDescuentoDeNovedad = (linea: LineaCalculada): boolean =>
  linea.tipo === 'descuento' && linea.origen === 'novedad';

/**
 * Limita los descuentos que la empresa agrega en el finiquito (novedades de monto de un concepto de descuento): el neto
 * nunca queda negativo y el aguinaldo y el Bono 14 no responden por ellos (§23.7.2, CT arts. 96, 99 y 100). Lo que no cabe
 * queda como `pendienteNoDescontado` en la línea y no se cobra; la prelación completa de embargos y préstamos es de PL-8.
 * Las cuotas del IGSS y del ISR son de ley: se descuentan primero y no se limitan.
 */
export function limitarDescuentosDelFiniquito(lineas: readonly LineaCalculada[]): LineaCalculada[] {
  const deLey = lineas
    .filter((linea) => linea.tipo === 'descuento' && !esDescuentoDeNovedad(linea))
    .reduce((suma, linea) => suma + linea.monto, 0);
  let disponible = Math.max(devengadoEnDineroDe(lineas.filter((linea) => !esDePrestacionAnual(linea))) - deLey, 0);
  return lineas.map((linea) => {
    if (!esDescuentoDeNovedad(linea)) return linea;
    const pedido = linea.monto + linea.pendienteNoDescontado;
    const monto = Math.min(pedido, disponible);
    disponible -= monto;
    return { ...linea, monto, pendienteNoDescontado: pedido - monto };
  });
}
