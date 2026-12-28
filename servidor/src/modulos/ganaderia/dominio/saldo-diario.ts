import { SaldoDeLoteInsuficiente } from './errores-de-movimientos.js';
import { esEntrada, type TipoDeMovimiento } from './movimiento-de-lote.js';

/** Lo que el saldo necesita de cada movimiento **vigente** de un lote. */
export interface MovimientoParaSaldo {
  fecha: string;
  tipo: TipoDeMovimiento;
  categoria: string;
  cabezas: number;
}

export const conSigno = ({ tipo, cabezas }: Pick<MovimientoParaSaldo, 'tipo' | 'cabezas'>): number =>
  esEntrada(tipo) ? cabezas : -cabezas;

/**
 * El saldo de una categoría al cierre de cada día con movimientos, en orden de fecha. En un mismo día las entradas van
 * primero, así que basta con el cierre del día.
 */
export function saldosPorDia(
  movimientos: readonly MovimientoParaSaldo[],
  categoria: string,
): { fecha: string; saldo: number }[] {
  const delDia = new Map<string, number>();
  for (const m of movimientos)
    if (m.categoria === categoria) delDia.set(m.fecha, (delDia.get(m.fecha) ?? 0) + conSigno(m));
  let saldo = 0;
  return [...delDia.keys()].sort().map((fecha) => ({ fecha, saldo: (saldo += delDia.get(fecha)!) }));
}

/** Las cabezas del lote al final de `fecha` (sin fecha, todo lo anotado), de una categoría o de todas. */
export function saldoAl(movimientos: readonly MovimientoParaSaldo[], fecha?: string, categoria?: string): number {
  return movimientos
    .filter((m) => (fecha === undefined || m.fecha <= fecha) && (categoria === undefined || m.categoria === categoria))
    .reduce((total, m) => total + conSigno(m), 0);
}

/**
 * Cuántas cabezas se pueden sacar en `fecha` sin dejar negativo ese día ni ninguno posterior.
 */
export function disponibleDesde(movimientos: readonly MovimientoParaSaldo[], categoria: string, fecha: string): number {
  const posteriores = saldosPorDia(movimientos, categoria).filter((dia) => dia.fecha > fecha);
  return Math.max(0, Math.min(saldoAl(movimientos, fecha, categoria), ...posteriores.map((dia) => dia.saldo)));
}

/** @throws SaldoDeLoteInsuficiente si la salida deja negativo su día o uno posterior. */
export function exigirSaldoPara(movimientos: readonly MovimientoParaSaldo[], salida: MovimientoParaSaldo): void {
  const disponible = disponibleDesde(movimientos, salida.categoria, salida.fecha);
  if (salida.cabezas <= disponible) return;
  throw new SaldoDeLoteInsuficiente(`Quedan ${disponible} de esa categoría en el lote al ${salida.fecha}.`, {
    disponibles: disponible,
    categoria: salida.categoria,
  });
}

/**
 * Lo que queda del libro al quitar los movimientos anulados no puede ser negativo ningún día.
 * @throws SaldoDeLoteInsuficiente diciendo qué salidas anular antes.
 */
export function exigirQueSePuedaQuitar(
  quedan: readonly MovimientoParaSaldo[],
  quitados: readonly MovimientoParaSaldo[],
): void {
  for (const categoria of new Set(quitados.map((m) => m.categoria))) {
    const falta = saldosPorDia(quedan, categoria).find((dia) => dia.saldo < 0);
    if (!falta) continue;
    throw new SaldoDeLoteInsuficiente(
      `No se puede anular: el ${falta.fecha} faltarían ${-falta.saldo}. Anule primero ${salidasPosteriores(quedan, categoria)}.`,
      { categoria, fecha: falta.fecha },
    );
  }
}

const NOMBRES: Partial<Record<TipoDeMovimiento, string>> = {
  muerte: 'las muertes',
  descarte: 'los descartes',
  baja: 'la venta o baja',
  paso_salida: 'el paso de cabezas',
  traslado_salida: 'el traslado',
};

function salidasPosteriores(movimientos: readonly MovimientoParaSaldo[], categoria: string): string {
  const salidas = movimientos.filter((m) => m.categoria === categoria && !esEntrada(m.tipo));
  const textos = [...new Set(salidas.map((m) => `${NOMBRES[m.tipo]} del ${m.fecha}`))];
  return textos.slice(0, 3).join(', ') || 'las salidas de esas cabezas';
}

/**
 * Las cabezas que el lote tuvo en `fecha`: las que había al empezar el día más las que entraron en él, aunque después
 * hayan salido. Lo que sale y entra al mismo lote (cambiar de categoría o trasladarlo de finca) no cuenta dos veces.
 */
export function cabezasQueHubo(
  movimientos: readonly (MovimientoParaSaldo & { parId: string | null })[],
  fecha: string,
): number {
  const antes = movimientos.filter((m) => m.fecha < fecha).reduce((total, m) => total + conSigno(m), 0);
  const delDia = movimientos.filter((m) => m.fecha === fecha);
  const salidas = new Set(delDia.filter((m) => !esEntrada(m.tipo) && m.parId !== null).map((m) => m.parId));
  return delDia
    .filter((m) => esEntrada(m.tipo) && !salidas.has(m.parId))
    .reduce((total, m) => total + m.cabezas, antes);
}
