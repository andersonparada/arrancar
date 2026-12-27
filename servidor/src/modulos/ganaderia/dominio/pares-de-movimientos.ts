import { LoteFueraDeLaVista } from './errores-de-movimientos.js';
import type { PropiedadesDeMovimiento } from './movimiento-de-lote.js';

/**
 * La salida y la entrada unidas por un `parId` se anulan juntas: si solo se ve una, la otra es de un lote que está en
 * una finca fuera del alcance del operador.
 * @throws LoteFueraDeLaVista
 */
export function exigirParesCompletos(filas: readonly PropiedadesDeMovimiento[]): void {
  const porPar = new Map<string, number>();
  for (const { parId } of filas) if (parId !== null) porPar.set(parId, (porPar.get(parId) ?? 0) + 1);
  if ([...porPar.values()].some((cuantas) => cuantas < 2)) throw new LoteFueraDeLaVista();
}

/**
 * Las filas que se ven de un documento (venta, compra o traslado) deben sumar sus cabezas: las que faltan son de un lote
 * que hoy está en una finca fuera del alcance del operador.
 * @throws LoteFueraDeLaVista
 */
export function exigirCabezasALaVista(filas: readonly { cabezas: number }[], cabezas: number): void {
  if (filas.reduce((total, fila) => total + fila.cabezas, 0) !== cabezas) throw new LoteFueraDeLaVista();
}

/**
 * De un traslado de cabezas deben verse todos sus pares, y sus entradas sumar las cabezas trasladadas.
 * @throws LoteFueraDeLaVista
 */
export function exigirTrasladoCompleto(filas: readonly PropiedadesDeMovimiento[], cabezas: number): void {
  exigirParesCompletos(filas);
  const entradas = filas.filter((fila) => fila.tipo === 'traslado_entrada');
  exigirCabezasALaVista(entradas, cabezas);
}
