/** Cruces entre lados, huecos y partes. Método directo: con 2,000 vértices son unos 2 millones de pares. */
import { dentroDe, seTocan, siguiente, type AnilloPlano, type Segmento } from './plano.js';
import { DibujoConLadosCruzados, DibujoInvalido } from './errores-de-dibujo.js';
import type { Punto } from './proyeccion.js';

const lado = (anillo: AnilloPlano, i: number): Segmento => [anillo[i] as Punto, siguiente(anillo, i)];

const alejados = ([a, b]: Segmento, [c, d]: Segmento): boolean =>
  Math.min(a.x, b.x) > Math.max(c.x, d.x) ||
  Math.min(c.x, d.x) > Math.max(a.x, b.x) ||
  Math.min(a.y, b.y) > Math.max(c.y, d.y) ||
  Math.min(c.y, d.y) > Math.max(a.y, b.y);

const cruzan = (uno: Segmento, otro: Segmento): boolean => !alejados(uno, otro) && seTocan(uno, otro);

/** Dos lados seguidos comparten un vértice; solo son un cruce si uno regresa sobre el otro. */
function seRegresa([a, b]: Segmento, [, c]: Segmento): boolean {
  const cruz = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
  const punto = (b.x - a.x) * (c.x - b.x) + (b.y - a.y) * (c.y - b.y);
  return cruz === 0 && punto < 0;
}

function crucesDelLado(anillo: AnilloPlano, i: number): number | null {
  const n = anillo.length;
  const propio = lado(anillo, i);
  if (seRegresa(propio, lado(anillo, (i + 1) % n))) return (i + 1) % n;
  for (let j = i + 2; j < n; j++) {
    if (i === 0 && j === n - 1) continue;
    if (cruzan(propio, lado(anillo, j))) return j;
  }
  return null;
}

/** @throws DibujoConLadosCruzados con el número de los dos lados (el lado 1 sale de la primera esquina). */
export function exigirAnilloSimple(anillo: AnilloPlano): void {
  for (let i = 0; i < anillo.length; i++) {
    const otro = crucesDelLado(anillo, i);
    if (otro !== null) throw new DibujoConLadosCruzados(i + 1, otro + 1);
  }
}

function anillosQueSeTocan(uno: AnilloPlano, otro: AnilloPlano): boolean {
  return uno.some((_, i) => otro.some((__, j) => cruzan(lado(uno, i), lado(otro, j))));
}

function exigirHuecos([contorno, ...huecos]: AnilloPlano[]): void {
  huecos.forEach((hueco, i) => {
    const fuera = !dentroDe(hueco[0] as Punto, contorno as AnilloPlano) || anillosQueSeTocan(hueco, contorno ?? []);
    if (fuera) throw new DibujoInvalido('Cada hueco debe quedar dentro de su contorno, sin tocarlo.');
    const encimado = huecos
      .slice(i + 1)
      .some(
        (otro) =>
          anillosQueSeTocan(hueco, otro) || dentroDe(otro[0] as Punto, hueco) || dentroDe(hueco[0] as Punto, otro),
      );
    if (encimado) throw new DibujoInvalido('Dos huecos del dibujo se enciman.');
  });
}

/** Una parte puede estar dentro del hueco de otra, pero no sobre su terreno. */
function parteSobre([contorno]: AnilloPlano[], [otroContorno, ...huecos]: AnilloPlano[]): boolean {
  const punto = (contorno as AnilloPlano)[0] as Punto;
  return dentroDe(punto, otroContorno as AnilloPlano) && !huecos.some((hueco) => dentroDe(punto, hueco));
}

export function exigirHuecosYPartes(partes: AnilloPlano[][]): void {
  partes.forEach(exigirHuecos);
  partes.forEach((parte, i) => {
    for (const otra of partes.slice(i + 1)) {
      const encimadas =
        parte.some((anillo) => otra.some((vecino) => anillosQueSeTocan(anillo, vecino))) ||
        parteSobre(parte, otra) ||
        parteSobre(otra, parte);
      if (encimadas) throw new DibujoInvalido('Dos partes del dibujo se enciman: sepárelas o dibuje una sola.');
    }
  });
}
