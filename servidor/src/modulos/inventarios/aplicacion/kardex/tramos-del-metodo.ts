import type { TramoDeMetodo } from '../../dominio/costeo/tramos-de-metodo.js';
import type { MetodoDeCosteo } from '../../dominio/costeo/tipos.js';

/** La historia del método de la empresa como tramos; con un solo método (o sin historia) rige `metodo` siempre. */
export function tramosDelMetodo(
  historia: ReadonlyArray<{ desde: string; metodo: MetodoDeCosteo }>,
  metodo: MetodoDeCosteo,
): TramoDeMetodo[] {
  if (historia.length < 2) return [{ desde: '0000-01-01', metodo }];
  return historia.map((fila) => ({ desde: fila.desde, metodo: fila.metodo }));
}
