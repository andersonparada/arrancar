import { formasDe, type Supuesto } from './dudas-de-la-orden.js';
import { esAlimentosVigentes } from './orden-de-embargos.js';
import type { ClaseEnElRecibo, OrdenParaMedir } from './orden-para-medir.js';

/** Si la orden es de alimentos con prioridad, no lo es o depende de lo que está sin confirmar. */
export function claseDeAlimentos(orden: OrdenParaMedir): ClaseEnElRecibo {
  const clases = formasDe(orden).map(esAlimentosVigentes);
  if (clases.every(Boolean)) return 'si';
  return clases.some(Boolean) ? 'en_duda' : 'no';
}

/** Lo que dicen de la presencia de alimentos las órdenes que corren y no piden nada: con ellas no se arman supuestos. */
export function alimentosSinPedir(ordenes: readonly OrdenParaMedir[]): ClaseEnElRecibo {
  const clases = ordenes.map(claseDeAlimentos);
  if (clases.includes('si')) return 'si';
  return clases.includes('en_duda') ? 'en_duda' : 'no';
}

/**
 * ¿Hay alimentos en el recibo bajo el supuesto? Basta con que corra una orden de alimentos, aunque pida cero: así lo
 * toma el cálculo y el embargo común queda con el tope adicional. Si de una que no pide nada no se sabe la clase, se
 * prueban los dos casos y la medición se queda con el que menos deja seguro.
 */
export function presenciasDeAlimentos(
  { corren, sinPedir }: { corren: ReadonlySet<string>; sinPedir: ClaseEnElRecibo },
  supuesto: Supuesto,
): boolean[] {
  const pidiendo = [...supuesto].some(([id, forma]) => corren.has(id) && esAlimentosVigentes(forma));
  if (pidiendo || sinPedir === 'si') return [true];
  return sinPedir === 'en_duda' ? [false, true] : [false];
}
