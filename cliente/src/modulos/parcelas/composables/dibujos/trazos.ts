/** De posiciones a las coordenadas de un SVG, con el norte arriba. Sin Vue. */
import type { Posicion } from '../../servicios/dibujos.api';
import { aPlano } from './figura';
import type { Punto } from './proyeccion';

export interface Lienzo {
  origen: Posicion;
  /** `viewBox` en metros: la y crece hacia el sur, como en la pantalla. */
  minX: number;
  minY: number;
  ancho: number;
  alto: number;
}

/** El rectángulo que abarca todas las posiciones, con un margen. */
export function lienzoDe(posiciones: Posicion[], margen = 0.08): Lienzo | null {
  const origen = posiciones[0];
  if (!origen) return null;
  const puntos = aPlano(posiciones, origen);
  const xs = puntos.map(({ x }) => x);
  const ys = puntos.map(({ y }) => -y);
  const ancho = Math.max(Math.max(...xs) - Math.min(...xs), 10);
  const alto = Math.max(Math.max(...ys) - Math.min(...ys), 10);
  const extra = Math.max(ancho, alto) * margen;
  return {
    origen,
    minX: Math.min(...xs) - extra,
    minY: Math.min(...ys) - extra,
    ancho: ancho + 2 * extra,
    alto: alto + 2 * extra,
  };
}

export const enLienzo = (posiciones: Posicion[], { origen }: Lienzo): Punto[] =>
  aPlano(posiciones, origen).map(({ x, y }) => ({ x, y: -y }));

export function trazo(posiciones: Posicion[], lienzo: Lienzo, cerrado: boolean): string {
  const puntos = enLienzo(posiciones, lienzo).map(({ x, y }) => `${x.toFixed(2)},${y.toFixed(2)}`);
  if (puntos.length === 0) return '';
  return `M${puntos.join(' L')}${cerrado ? ' Z' : ''}`;
}

/** Un largo «redondo» (1, 2 o 5 por una potencia de 10) para la barra de escala: cerca de un cuarto del ancho. */
export function largoDeEscala(ancho: number): number {
  const objetivo = ancho / 4;
  const potencia = 10 ** Math.floor(Math.log10(objetivo));
  const factor = [5, 2, 1].find((f) => f * potencia <= objetivo) ?? 1;
  return factor * potencia;
}
