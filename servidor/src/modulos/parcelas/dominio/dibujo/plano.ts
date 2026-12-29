/** Geometría en metros (GTM con un origen local). Los anillos van sin repetir el primer punto al final. */
import { proyectar, type Posicion, type Punto } from './proyeccion.js';

export type AnilloPlano = Punto[];

/** Proyecta a GTM restando un origen local, para no perder precisión al multiplicar cifras grandes. */
export function aPlano(posiciones: Posicion[], origen: Punto): AnilloPlano {
  return posiciones.map((posicion) => {
    const punto = proyectar('gtm', posicion);
    return { x: punto.x - origen.x, y: punto.y - origen.y };
  });
}

export function origenDe(posicion: Posicion): Punto {
  return proyectar('gtm', posicion);
}

export function siguiente<T>(lista: T[], indice: number): T {
  return lista[(indice + 1) % lista.length] as T;
}

export function anterior<T>(lista: T[], indice: number): T {
  return lista[(indice + lista.length - 1) % lista.length] as T;
}

export function distancia(a: Punto, b: Punto): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

/** Área con signo por la fórmula del agrimensor (Gauss): positiva si va en sentido antihorario. */
export function areaConSigno(anillo: AnilloPlano): number {
  const doble = anillo.reduce((suma, p, i) => {
    const q = siguiente(anillo, i);
    return suma + p.x * q.y - q.x * p.y;
  }, 0);
  return doble / 2;
}

export function perimetro(anillo: AnilloPlano): number {
  return anillo.reduce((suma, p, i) => suma + distancia(p, siguiente(anillo, i)), 0);
}

/** Distancia de un punto al segmento `a`-`b`. */
export function distanciaAlSegmento(p: Punto, a: Punto, b: Punto): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const largo = dx * dx + dy * dy;
  const t = largo === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / largo));
  return distancia(p, { x: a.x + t * dx, y: a.y + t * dy });
}

const orientacion = (a: Punto, b: Punto, c: Punto): number =>
  Math.sign((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));

const enCaja = (p: Punto, a: Punto, b: Punto): boolean =>
  p.x >= Math.min(a.x, b.x) && p.x <= Math.max(a.x, b.x) && p.y >= Math.min(a.y, b.y) && p.y <= Math.max(a.y, b.y);

export type Segmento = [Punto, Punto];

/** ¿Los dos segmentos se cruzan o se tocan? */
export function seTocan([a, b]: Segmento, [c, d]: Segmento): boolean {
  const o1 = orientacion(a, b, c);
  const o2 = orientacion(a, b, d);
  const o3 = orientacion(c, d, a);
  const o4 = orientacion(c, d, b);
  if (o1 !== o2 && o3 !== o4) return true;
  const apoyos: [number, Punto, Segmento][] = [
    [o1, c, [a, b]],
    [o2, d, [a, b]],
    [o3, a, [c, d]],
    [o4, b, [c, d]],
  ];
  return apoyos.some(([o, punto, [desde, hasta]]) => o === 0 && enCaja(punto, desde, hasta));
}

/** Regla par-impar: ¿el punto queda dentro del anillo? */
export function dentroDe(p: Punto, anillo: AnilloPlano): boolean {
  let dentro = false;
  anillo.forEach((a, i) => {
    const b = siguiente(anillo, i);
    if (a.y > p.y !== b.y > p.y && p.x < a.x + ((p.y - a.y) / (b.y - a.y)) * (b.x - a.x)) dentro = !dentro;
  });
  return dentro;
}
