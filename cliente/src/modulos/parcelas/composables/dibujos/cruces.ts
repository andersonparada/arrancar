/**
 * Lados cruzados, revisados en el teléfono antes de salir del terreno. Es la misma regla del servidor
 * (`dominio/dibujo/geometria-cruces.ts`), que es quien decide. Sin Vue.
 */
import { contornoDe, type Caminata } from './caminata';
import { aPlano } from './figura';
import type { Punto } from './proyeccion';

const SEPARACION_MINIMA_M = 0.01;

type Lado = [Punto, Punto, number];

const orientacion = (a: Punto, b: Punto, c: Punto): number =>
  Math.sign((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));

const enCaja = (p: Punto, a: Punto, b: Punto): boolean =>
  p.x >= Math.min(a.x, b.x) && p.x <= Math.max(a.x, b.x) && p.y >= Math.min(a.y, b.y) && p.y <= Math.max(a.y, b.y);

const alejados = ([a, b]: Lado, [c, d]: Lado): boolean =>
  Math.min(a.x, b.x) > Math.max(c.x, d.x) ||
  Math.min(c.x, d.x) > Math.max(a.x, b.x) ||
  Math.min(a.y, b.y) > Math.max(c.y, d.y) ||
  Math.min(c.y, d.y) > Math.max(a.y, b.y);

function seTocan([a, b]: Lado, [c, d]: Lado): boolean {
  const o1 = orientacion(a, b, c);
  const o2 = orientacion(a, b, d);
  const o3 = orientacion(c, d, a);
  const o4 = orientacion(c, d, b);
  if (o1 !== o2 && o3 !== o4) return true;
  const apoyos: [number, Punto, Punto, Punto][] = [
    [o1, c, a, b],
    [o2, d, a, b],
    [o3, a, c, d],
    [o4, b, c, d],
  ];
  return apoyos.some(([o, punto, desde, hasta]) => o === 0 && enCaja(punto, desde, hasta));
}

/** Dos lados seguidos comparten un punto; solo se cruzan si uno regresa sobre el otro. */
const seRegresa = ([a, b]: Lado, [, c]: Lado): boolean =>
  orientacion(a, b, c) === 0 && (b.x - a.x) * (c.x - b.x) + (b.y - a.y) * (c.y - b.y) < 0;

/** Los lados del contorno cerrado, sin puntos repetidos; cada uno recuerda en qué punto empieza. */
function ladosDe(puntos: Punto[]): Lado[] {
  const cerca = (a: Punto, b: Punto): boolean => Math.hypot(b.x - a.x, b.y - a.y) < SEPARACION_MINIMA_M;
  const indices: number[] = [];
  puntos.forEach((punto, i) => {
    const previo = puntos[indices.at(-1) ?? -1];
    if (!previo || !cerca(previo, punto)) indices.push(i);
  });
  while (indices.length > 1 && cerca(puntos[0]!, puntos[indices.at(-1)!]!)) indices.pop();
  return indices.map((inicio, i) => [puntos[inicio]!, puntos[indices[(i + 1) % indices.length]!]!, inicio]);
}

function primerCruce(lados: Lado[]): [Lado, Lado] | null {
  const n = lados.length;
  for (let i = 0; i < n; i++) {
    const propio = lados[i]!;
    const vecino = lados[(i + 1) % n]!;
    if (seRegresa(propio, vecino)) return [propio, vecino];
    for (let j = i + 2; j < n - (i === 0 ? 1 : 0); j++) {
      const otro = lados[j]!;
      if (!alejados(propio, otro) && seTocan(propio, otro)) return [propio, otro];
    }
  }
  return null;
}

/** En qué punto del contorno quedó cada esquina numerada. */
function puntosDeEsquina({ esquinas }: Caminata): number[] {
  let siguiente = 0;
  return esquinas.map(({ tramo }) => {
    const propio = siguiente + (tramo?.puntos.length ?? 0);
    siguiente = propio + 1;
    return propio;
  });
}

/** El lado que se ve en pantalla (entre dos esquinas numeradas) al que pertenece ese punto de la orilla. */
function nombreDelLado(esquinas: number[], punto: number): string {
  const anteriores = esquinas.filter((i) => i <= punto).length;
  const desde = anteriores === 0 ? esquinas.length : anteriores;
  return `el lado de la esquina ${desde} a la ${(desde % esquinas.length) + 1}`;
}

/** Qué se cruza, dicho con las esquinas numeradas; `null` si la figura está bien. */
export function cruceDe(caminata: Caminata): string | null {
  const cruce = primerCruce(ladosDe(aPlano(contornoDe(caminata))));
  if (!cruce) return null;
  const esquinas = puntosDeEsquina(caminata);
  const [uno, otro] = cruce.map(([, , inicio]) => nombreDelLado(esquinas, inicio)) as [string, string];
  const que = uno === otro ? `${uno} se cruza consigo mismo` : `${uno} se cruza con ${otro}`;
  return `${que[0]!.toUpperCase()}${que.slice(1)}. Así no se puede guardar: deshaga hasta ese lado y vuelva a marcarlo antes de salir del terreno.`;
}
