/**
 * El IVA que rebaja una devolución de una venta sin factura (D6): el IVA vivo de la venta menos el de lo gravado que
 * queda, concepto por concepto. Así las partes nunca suman un centavo de más y la última se lleva el resto.
 */
import { agruparPor } from '../../core/compartido/dominio/agrupar.js';
import { sinIvaPorLlave } from '../../core/compartido/dominio/iva-de-la-factura.js';
import type { FilaPorDevolver, LineaVendida } from './devolucion-de-venta.js';

/** Una fila de una devolución vigente anterior; sin IVA anotado si es de antes de guardarlo. */
export interface FilaYaDevuelta {
  devolucionId: string;
  lineaId: string;
  montoCentavos: number;
  ivaCentavos: number | null;
}

type Concepto = string | null;

interface Monto {
  llave: Concepto;
  totalCentavos: number;
  gravado: boolean;
}

/** El IVA de cada concepto tal como lo asienta Contabilidad: lo vendido menos su ingreso. */
function ivaPorConcepto(montos: readonly Monto[]): Map<Concepto, number> {
  const totales = new Map<Concepto, number>();
  for (const { llave, totalCentavos } of montos) totales.set(llave, (totales.get(llave) ?? 0) + totalCentavos);
  const { ingresos } = sinIvaPorLlave(montos);
  return new Map(ingresos.map(({ llave, montoCentavos }) => [llave, totales.get(llave)! - montoCentavos]));
}

const montoDe = (linea: LineaVendida, totalCentavos: number): Monto => ({
  ...{ llave: linea.conceptoDeIngresoId, totalCentavos },
  gravado: linea.claseFiscal === 'gravada',
});

/** Lo rebajado por las devoluciones vigentes: lo anotado, o lo que se calculó al asentarlas antes de anotarlo. */
function yaRebajado(lineas: ReadonlyMap<string, LineaVendida>, previas: readonly FilaYaDevuelta[]) {
  const rebajado = new Map<Concepto, number>();
  const sumar = (llave: Concepto, iva: number) => rebajado.set(llave, (rebajado.get(llave) ?? 0) + iva);
  for (const filas of agruparPor(previas, (fila) => fila.devolucionId).values()) {
    if (filas.every(({ ivaCentavos }) => ivaCentavos !== null)) {
      filas.forEach((fila) => sumar(lineas.get(fila.lineaId)!.conceptoDeIngresoId, fila.ivaCentavos!));
      continue;
    }
    const montos = filas.map((fila) => montoDe(lineas.get(fila.lineaId)!, fila.montoCentavos));
    ivaPorConcepto(montos).forEach((iva, llave) => sumar(llave, iva));
  }
  return rebajado;
}

function gravadoDevueltoPorConcepto(
  lineas: ReadonlyMap<string, LineaVendida>,
  devuelto: ReadonlyMap<string, number>,
): Map<Concepto, number> {
  const porConcepto = new Map<Concepto, number>();
  for (const [lineaId, monto] of devuelto) {
    const { claseFiscal, conceptoDeIngresoId: llave } = lineas.get(lineaId)!;
    if (claseFiscal === 'gravada') porConcepto.set(llave, (porConcepto.get(llave) ?? 0) + monto);
  }
  return porConcepto;
}

/** Cuánto IVA rebaja cada concepto que devuelve algo gravado. */
function ivaQueSeRebaja(
  vendidas: readonly LineaVendida[],
  previas: readonly FilaYaDevuelta[],
  devuelto: ReadonlyMap<string, number>,
): Map<Concepto, number> {
  const lineas = new Map(vendidas.map((linea) => [linea.lineaId, linea]));
  const deLaVenta = ivaPorConcepto(vendidas.map((linea) => montoDe(linea, linea.totalCentavos)));
  const rebajado = yaRebajado(lineas, previas);
  const queda = vendidas.map((linea) => {
    const neto = linea.totalCentavos - linea.devueltaCentavos - (devuelto.get(linea.lineaId) ?? 0);
    return montoDe(linea, neto);
  });
  const delQueQueda = ivaPorConcepto(queda);
  return new Map(
    [...gravadoDevueltoPorConcepto(lineas, devuelto)].map(([llave, monto]) => {
      const vivo = (deLaVenta.get(llave) ?? 0) - (rebajado.get(llave) ?? 0);
      const parte = vivo - (delQueQueda.get(llave) ?? 0);
      // Nunca menor que cero ni mayor que el IVA vivo o que lo devuelto.
      return [llave, Math.max(0, Math.min(parte, vivo, monto))];
    }),
  );
}

/** Las filas de la devolución, cada una con el IVA que rebaja. */
export function conElIvaQueRebaja(
  vendidas: readonly LineaVendida[],
  previas: readonly FilaYaDevuelta[],
  filas: readonly FilaPorDevolver[],
): FilaPorDevolver[] {
  const devuelto = new Map<string, number>();
  for (const { lineaId, montoCentavos } of filas) devuelto.set(lineaId, (devuelto.get(lineaId) ?? 0) + montoCentavos);
  const porRepartir = ivaQueSeRebaja(vendidas, previas, devuelto);
  const lineas = new Map(vendidas.map((linea) => [linea.lineaId, linea]));
  return filas.map((fila) => {
    const { claseFiscal, conceptoDeIngresoId } = lineas.get(fila.lineaId)!;
    const pendiente = claseFiscal === 'gravada' ? (porRepartir.get(conceptoDeIngresoId) ?? 0) : 0;
    const ivaCentavos = Math.min(pendiente, fila.montoCentavos);
    if (ivaCentavos > 0) porRepartir.set(conceptoDeIngresoId, pendiente - ivaCentavos);
    return { ...fila, ivaCentavos };
  });
}
