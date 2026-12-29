/**
 * Lo que se le muestra a quien sube un archivo o escribe coordenadas, antes de guardar: cada figura con sus medidas o
 * con lo que tiene de malo. No guarda nada; al guardar se revisa otra vez.
 */
import { DatoInvalido } from '../../../core/compartido/dominio/errores.js';
import { exigirTamanoPosible } from './forma-de-dibujo.js';
import { aGeoJson, limpiarFigura } from './geometria.js';
import { medidas } from './medidas.js';
import { distancia, origenDe } from './plano.js';
import type { Posicion } from './proyeccion.js';

/** Una figura tal como llegó: partes → anillos → `[longitud, latitud]`. */
export interface FiguraCruda {
  nombre: string | null;
  partes: Posicion[][][];
  /** Venía como una línea abierta y se ofrece cerrarla. */
  seCerro: boolean;
  /** Lo que ya se sabe que está mal (una coordenada ilegible). */
  problema: string | null;
}

export interface FiguraLeida {
  nombre: string | null;
  seCerro: boolean;
  problema: string | null;
  /** La figura limpia, con los anillos cerrados; nula si no sirve. */
  geometria: Posicion[][][] | null;
  areaCalculadaM2: string | null;
  perimetroM: string | null;
  vertices: number;
  /** Del punto de la parcela al centro de la figura; nulo si la parcela no tiene punto. */
  distanciaM: number | null;
}

/** El centro aproximado del primer contorno: basta para saber si cae cerca de la finca. */
function centroDe(partes: Posicion[][][]): Posicion | null {
  // Sin el punto que cierra, que contaría dos veces.
  const contorno = partes[0]?.[0]?.slice(0, -1) ?? [];
  if (contorno.length === 0) return null;
  const [longitud, latitud] = contorno.reduce(([x, y], [a, b]) => [x + a, y + b], [0, 0]);
  return [longitud / contorno.length, latitud / contorno.length];
}

function distanciaAlPunto(partes: Posicion[][][], punto: Posicion | null): number | null {
  const centro = centroDe(partes);
  return punto && centro ? Math.round(distancia(origenDe(punto), origenDe(centro))) : null;
}

const conProblema = ({ nombre, seCerro }: FiguraCruda, problema: string): FiguraLeida => ({
  nombre,
  seCerro,
  problema,
  geometria: null,
  areaCalculadaM2: null,
  perimetroM: null,
  vertices: 0,
  distanciaM: null,
});

/** Una figura mala lleva su propio problema; no tumba a las demás. */
export function revisarFigura(cruda: FiguraCruda, punto: Posicion | null): FiguraLeida {
  if (cruda.problema) return conProblema(cruda, cruda.problema);
  try {
    const limpia = limpiarFigura(cruda.partes);
    exigirTamanoPosible(limpia);
    const geometria = aGeoJson(limpia).coordinates;
    const { areaM2, perimetroM } = medidas(limpia);
    return {
      nombre: cruda.nombre,
      seCerro: cruda.seCerro,
      problema: null,
      geometria,
      areaCalculadaM2: areaM2.toFixed(2),
      perimetroM: perimetroM.toFixed(2),
      vertices: limpia.vertices,
      distanciaM: distanciaAlPunto(geometria, punto),
    };
  } catch (error) {
    if (error instanceof DatoInvalido) return conProblema(cruda, error.message);
    throw error;
  }
}
