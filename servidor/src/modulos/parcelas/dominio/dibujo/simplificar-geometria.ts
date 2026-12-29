import type { MultiPoligono } from './geometria.js';
import { aPlano, origenDe } from './plano.js';
import type { Posicion } from './proyeccion.js';
import { indicesSimplificados } from './simplificacion.js';

function simplificarAnillo(cerrado: Posicion[], tolerancia: number): Posicion[] {
  const abierto = cerrado.slice(0, -1);
  const primero = abierto[0];
  if (!primero) return cerrado;
  const indices = indicesSimplificados(aPlano(abierto, origenDe(primero)), tolerancia);
  const reducido = indices.map((i) => abierto[i] as Posicion);
  return [...reducido, reducido[0] as Posicion];
}

/** La forma con menos puntos, para dibujar el plano de toda la finca. */
export function simplificarGeometria({ type, coordinates }: MultiPoligono, tolerancia = 1): MultiPoligono {
  return { type, coordinates: coordinates.map((parte) => parte.map((a) => simplificarAnillo(a, tolerancia))) };
}
