import type { Capa, MovimientoDeCosto, PosicionEnKardex, TipoDeMovimiento } from './tipos.js';

const PESO_DEL_TIPO: Record<TipoDeMovimiento, number> = {
  entrada: 0,
  traslado_de_entrada: 0,
  valor: 1,
  salida: 2,
  traslado_de_salida: 2,
};

function pesoDelDia(m: PosicionEnKardex): number {
  if (m.deCorreccion) return PESO_DEL_TIPO.valor;
  return PESO_DEL_TIPO[m.enOrdenDeSalida ? 'salida' : m.tipo];
}

/** Compara por `(fecha, entradas antes que valores antes que salidas, secuencia)`. */
export function compararEnKardex(a: PosicionEnKardex, b: PosicionEnKardex): number {
  if (a.fecha !== b.fecha) return a.fecha < b.fecha ? -1 : 1;
  const porTipo = pesoDelDia(a) - pesoDelDia(b);
  return porTipo !== 0 ? porTipo : a.secuencia - b.secuencia;
}

/** Copia ordenada según el kardex (§7.2); no altera la original. */
export function ordenarKardex<T extends PosicionEnKardex>(movimientos: readonly T[]): T[] {
  return [...movimientos].sort(compararEnKardex);
}

/** Si el movimiento suma existencia a su bodega (entradas y mitad de destino del traslado). */
export function sumaExistencia(tipo: TipoDeMovimiento): boolean {
  return tipo === 'entrada' || tipo === 'traslado_de_entrada';
}

/** Las capas se consumen de la más antigua (`fecha`, `secuencia`). */
export function compararCapas(a: Capa, b: Capa): number {
  return compararEnKardex(
    { fecha: a.fecha, secuencia: a.secuencia, tipo: 'entrada' },
    { fecha: b.fecha, secuencia: b.secuencia, tipo: 'entrada' },
  );
}

/** Los de un tramo ya ordenados, seguidos de los posteriores que sus repartos deben mirar. */
export function seguidosDe<T extends PosicionEnKardex>(ordenados: readonly T[], posteriores: readonly T[] = []): T[] {
  return [...ordenados, ...ordenarKardex(posteriores)];
}

/**
 * Las devoluciones antes de la factura que un reparto ya debe descontar aunque en el kardex vayan después de él: las
 * de su mismo día (los valores van antes que las salidas) y las que ya estaban anotadas cuando se registró. Lo
 * devuelto no se compra, así que no absorbe el reparto sea cual sea la fecha de la liga.
 */
export function devolucionesPorDescontar(
  ordenados: readonly MovimientoDeCosto[],
  posicion: number,
): MovimientoDeCosto[] {
  const reparto = ordenados[posicion]!;
  if (!reparto.reparto) return [];
  return ordenados
    .slice(posicion + 1)
    .filter((d) => d.devolucion?.sinFactura && (d.fecha === reparto.fecha || d.secuencia < reparto.secuencia));
}
