/** Área, perímetro y margen al 95 % de una figura ya limpia (§4 del diseño). */
import type { FiguraLimpia } from './geometria.js';
import { anterior, areaConSigno, distancia, perimetro, siguiente, type AnilloPlano } from './plano.js';
import type { Punto } from './proyeccion.js';

/** El navegador da la precisión al 68 %; con error igual en todas direcciones, la desviación por eje es ésta. */
const DIVISOR_DE_PRECISION = 1.51;
/** En un recorrido los errores seguidos se parecen: se toma un vértice cada tantos metros (se calibra en campo). */
export const PASO_DEL_RECORRIDO_M = 120;

export function medidas({ partes }: FiguraLimpia): { areaM2: number; perimetroM: number } {
  const anillos = partes.flat().map((anillo) => anillo.plano);
  return {
    areaM2: anillos.reduce((suma, anillo) => suma + areaConSigno(anillo), 0),
    perimetroM: anillos.reduce((suma, anillo) => suma + perimetro(anillo), 0),
  };
}

/** El punto del anillo que queda a `avance` metros del primer vértice. */
function puntoA(anillo: AnilloPlano, avance: number): Punto {
  let resto = avance;
  for (let i = 0; i < anillo.length; i++) {
    const a = anillo[i] as Punto;
    const b = siguiente(anillo, i);
    const largo = distancia(a, b);
    if (resto <= largo && largo > 0) {
      return { x: a.x + ((b.x - a.x) * resto) / largo, y: a.y + ((b.y - a.y) * resto) / largo };
    }
    resto -= largo;
  }
  return anillo[0] as Punto;
}

function remuestrear(anillo: AnilloPlano): AnilloPlano {
  const largo = perimetro(anillo);
  const cantidad = Math.max(4, Math.round(largo / PASO_DEL_RECORRIDO_M));
  return Array.from({ length: cantidad }, (_, i) => puntoA(anillo, (largo * i) / cantidad));
}

/** Σ (sᵢ/2)² × |Pᵢ₊₁ − Pᵢ₋₁|² de un anillo. */
function varianza(anillo: AnilloPlano, precisiones: number[] | number): number {
  return anillo.reduce((suma, _, i) => {
    const precision = typeof precisiones === 'number' ? precisiones : (precisiones[i] ?? 0);
    const s = precision / DIVISOR_DE_PRECISION;
    return suma + (s / 2) ** 2 * distancia(anterior(anillo, i), siguiente(anillo, i)) ** 2;
  }, 0);
}

/** Margen de una caminata de esquinas: `precisiones` va en el mismo orden que los vértices del contorno. */
export function margenDeEsquinas(anillo: AnilloPlano, precisiones: number[]): number {
  return 1.96 * Math.sqrt(varianza(anillo, precisiones));
}

export function margenDeRecorrido(anillo: AnilloPlano, precisionTipica: number): number {
  return 1.96 * Math.sqrt(varianza(remuestrear(anillo), precisionTipica));
}
