import type { MultiPoligono } from './geometria.js';
import { aPlano, origenDe } from './plano.js';
import type { Posicion } from './proyeccion.js';
import { indicesSimplificados, unoDeCadaTantos } from './simplificacion.js';

/** Para dibujar la finca entera sobran; acota lo que cuesta simplificar cada figura. */
const MAXIMO_DE_VERTICES_POR_FIGURA = 500;

interface Ajuste {
  tolerancia: number;
  tope: number;
}

function simplificarAnillo(cerrado: Posicion[], { tolerancia, tope }: Ajuste): Posicion[] {
  const abierto = unoDeCadaTantos(cerrado.slice(0, -1), tope);
  const primero = abierto[0];
  if (!primero) return cerrado;
  const indices = indicesSimplificados(aPlano(abierto, origenDe(primero)), tolerancia);
  const reducido = indices.map((i) => abierto[i] as Posicion);
  return [...reducido, reducido[0] as Posicion];
}

/** La forma con menos puntos, para dibujar el plano de toda la finca. */
export function simplificarGeometria({ type, coordinates }: MultiPoligono, tolerancia = 1): MultiPoligono {
  const tope = Math.max(Math.floor(MAXIMO_DE_VERTICES_POR_FIGURA / coordinates.length), 8);
  const ajuste = { tolerancia, tope };
  return { type, coordinates: coordinates.map((parte) => parte.map((a) => simplificarAnillo(a, ajuste))) };
}
