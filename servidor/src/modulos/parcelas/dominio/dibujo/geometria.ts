/**
 * Limpia y valida la forma de un terreno (§3 del diseño): quita vértices repetidos, cierra y ordena los anillos y
 * rechaza lados cruzados, huecos fuera de su contorno y partes encimadas.
 */
import { areaConSigno, aPlano, distancia, origenDe, siguiente, type AnilloPlano } from './plano.js';
import { DibujoFueraDeGuatemala, DibujoInvalido } from './errores-de-dibujo.js';
import { exigirAnilloSimple, exigirHuecosYPartes } from './geometria-cruces.js';
import type { Posicion, Punto } from './proyeccion.js';

/** GeoJSON `MultiPolygon`: cada parte es su contorno seguido de sus huecos, con los anillos cerrados. */
export interface MultiPoligono {
  type: 'MultiPolygon';
  coordinates: Posicion[][][];
}

export const TOPES = { vertices: 2000, partes: 20, huecos: 50 } as const;
const MINIMO_DE_SEPARACION_M = 0.01;

export interface AnilloLimpio {
  /** Sin repetir el primero al final. */
  posiciones: Posicion[];
  plano: AnilloPlano;
  /** Índice que tenía cada vértice conservado en el anillo recibido. */
  indices: number[];
}

export type ParteLimpia = AnilloLimpio[];

export interface FiguraLimpia {
  partes: ParteLimpia[];
  origen: Punto;
  vertices: number;
}

const redondear = (grados: number): number => Math.round(grados * 1e7) / 1e7;

export function estaEnGuatemala([longitud, latitud]: Posicion): boolean {
  const finita = Number.isFinite(longitud) && Number.isFinite(latitud);
  return finita && latitud >= 12 && latitud <= 19 && longitud >= -94 && longitud <= -87;
}

function exigirEnGuatemala(posicion: Posicion): void {
  if (!estaEnGuatemala(posicion)) throw new DibujoFueraDeGuatemala();
}

/** Índices de los vértices que se conservan: se saltan los repetidos o a menos de 1 cm del anterior. */
function sinRepetidos(plano: AnilloPlano): number[] {
  const indices: number[] = [];
  plano.forEach((punto, i) => {
    const previo = plano[indices.at(-1) ?? -1];
    if (!previo || distancia(previo, punto) >= MINIMO_DE_SEPARACION_M) indices.push(i);
  });
  const primero = plano[0] as Punto;
  while (indices.length > 1 && distancia(primero, plano[indices.at(-1) as number] as Punto) < MINIMO_DE_SEPARACION_M) {
    indices.pop();
  }
  return indices;
}

/** Invierte el sentido conservando el primer vértice. */
const invertir = <T>(lista: T[]): T[] => [lista[0] as T, ...lista.slice(1).reverse()];

function limpiarAnillo(anillo: Posicion[], origen: Punto, esHueco: boolean): AnilloLimpio {
  anillo.forEach(exigirEnGuatemala);
  const redondeadas = anillo.map(([x, y]): Posicion => [redondear(x), redondear(y)]);
  const plano = aPlano(redondeadas, origen);
  const indices = sinRepetidos(plano);
  if (indices.length < 3) throw new DibujoInvalido('Cada contorno necesita al menos 3 esquinas distintas.');
  const limpio = {
    posiciones: indices.map((i) => redondeadas[i] as Posicion),
    plano: indices.map((i) => plano[i] as Punto),
    indices,
  };
  exigirAnilloSimple(limpio.plano);
  const antihorario = areaConSigno(limpio.plano) > 0;
  if (antihorario !== esHueco) return limpio;
  return { posiciones: invertir(limpio.posiciones), plano: invertir(limpio.plano), indices: invertir(limpio.indices) };
}

function exigirTopes(partes: Posicion[][][]): void {
  const huecos = partes.reduce((suma, parte) => suma + parte.length - 1, 0);
  const vertices = partes.flat().reduce((suma, anillo) => suma + anillo.length, 0);
  // Cada anillo puede venir cerrado: se le perdona el punto repetido.
  const anillos = partes.flat().length;
  if (partes.length === 0 || partes.some((parte) => parte.length === 0)) throw new DibujoInvalido('Falta la forma.');
  if (partes.length > TOPES.partes) throw new DibujoInvalido(`El dibujo admite hasta ${TOPES.partes} partes.`);
  if (huecos > TOPES.huecos) throw new DibujoInvalido(`El dibujo admite hasta ${TOPES.huecos} huecos.`);
  if (vertices - anillos > TOPES.vertices)
    throw new DibujoInvalido(`El dibujo admite hasta ${TOPES.vertices} vértices.`);
}

/** @throws DibujoInvalido, DibujoFueraDeGuatemala o DibujoConLadosCruzados. */
export function limpiarFigura(partes: Posicion[][][]): FiguraLimpia {
  exigirTopes(partes);
  const primero = partes[0]?.[0]?.[0];
  if (!primero) throw new DibujoInvalido('Falta la forma.');
  exigirEnGuatemala(primero);
  const origen = origenDe(primero);
  const limpias = partes.map((parte) => parte.map((anillo, i) => limpiarAnillo(anillo, origen, i > 0)));
  exigirHuecosYPartes(limpias.map((parte) => parte.map((anillo) => anillo.plano)));
  const vertices = limpias.flat().reduce((suma, anillo) => suma + anillo.posiciones.length, 0);
  if (vertices > TOPES.vertices) throw new DibujoInvalido(`El dibujo admite hasta ${TOPES.vertices} vértices.`);
  return { partes: limpias, origen, vertices };
}

/** La figura como se guarda: anillos cerrados. */
export function aGeoJson({ partes }: FiguraLimpia): MultiPoligono {
  return {
    type: 'MultiPolygon',
    coordinates: partes.map((parte) =>
      parte.map(({ posiciones }) => [...posiciones, siguiente(posiciones, posiciones.length - 1)]),
    ),
  };
}
