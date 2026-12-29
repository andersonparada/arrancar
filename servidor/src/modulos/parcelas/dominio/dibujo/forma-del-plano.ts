/**
 * La forma que dibuja el plano de la finca: la misma figura con pocos vértices. Se calcula una vez, al registrar el
 * dibujo, y la consulta del plano solo la lee; así su costo no depende de lo enredada que sea la figura guardada.
 */
import type { MultiPoligono } from './geometria.js';
import { aPlano, origenDe } from './plano.js';
import type { Posicion } from './proyeccion.js';
import { indicesSimplificados } from './simplificacion.js';

/** Contando partes y huecos, sin los cierres. Alcanza para que las 20 partes y los 50 huecos sean un triángulo. */
export const VERTICES_POR_FIGURA_DEL_PLANO = 210;
/** En toda la respuesta: hasta unas 285 parcelas van completas y con más se reparte. */
export const VERTICES_POR_PLANO = 60_000;
/** Con más parcelas activas, la finca no se dibuja de una vez. */
export const PARCELAS_POR_PLANO = 2_000;

const TOLERANCIA_M = 1;
const MINIMO_POR_ANILLO = 3;

/** Recibe el anillo sin cerrar y devuelve a lo sumo `cuota` de sus vértices (nunca menos de 3). */
type Reduccion = (abierto: Posicion[], cuota: number) => Posicion[];

/** Exactamente `tope` elementos repartidos a lo largo de la lista, o todos si ya caben. */
function repartidos<T>(lista: T[], tope: number): T[] {
  if (lista.length <= tope) return lista;
  return Array.from({ length: tope }, (_, i) => lista[Math.floor((i * lista.length) / tope)] as T);
}

/** Si ni como triángulos caben todos los anillos, se dejan primero los contornos. */
function anillosQueCaben(partes: Posicion[][][], tope: number): Posicion[][][] {
  let libres = Math.floor(tope / MINIMO_POR_ANILLO);
  const contornos = Math.min(partes.length, libres);
  libres -= contornos;
  return partes.slice(0, contornos).map((parte) => {
    const huecos = parte.slice(1, 1 + libres);
    libres -= huecos.length;
    return [parte[0] as Posicion[], ...huecos];
  });
}

/** El tope se reparte entre todos los anillos: 3 para cada uno y el resto según sus vértices. */
function repartoDe(partes: Posicion[][][], tope: number): (anillo: Posicion[]) => number {
  const sobrantes = partes.flat().map((anillo) => anillo.length - 1 - MINIMO_POR_ANILLO);
  const total = sobrantes.reduce((suma, n) => suma + Math.max(n, 0), 0) || 1;
  const libre = tope - sobrantes.length * MINIMO_POR_ANILLO;
  return (anillo) =>
    MINIMO_POR_ANILLO + Math.floor((libre * Math.max(anillo.length - 1 - MINIMO_POR_ANILLO, 0)) / total);
}

/** La figura con a lo sumo `tope` vértices en total; los anillos van y vuelven cerrados. */
export function recortarForma(
  { type, coordinates }: MultiPoligono,
  tope: number,
  reducir: Reduccion = repartidos,
): MultiPoligono {
  const partes = anillosQueCaben(coordinates, tope);
  const cuotaDe = repartoDe(partes, tope);
  const recortar = (cerrado: Posicion[]): Posicion[] => {
    const abierto = reducir(cerrado.slice(0, -1), cuotaDe(cerrado));
    return [...abierto, abierto[0] as Posicion];
  };
  return { type, coordinates: partes.map((parte) => parte.map(recortar)) };
}

/** Acota los vértices antes de Douglas-Peucker, que en el peor caso crece con su cuadrado. */
const simplificar: Reduccion = (abierto, cuota) => {
  const corto = repartidos(abierto, cuota * 2);
  const indices = indicesSimplificados(aPlano(corto, origenDe(corto[0] as Posicion)), TOLERANCIA_M);
  return repartidos(
    indices.map((i) => corto[i] as Posicion),
    cuota,
  );
};

/** La forma que se guarda junto al dibujo: simplificada a 1 m y con tope de vértices. */
export function formaDelPlano(geometria: MultiPoligono): MultiPoligono {
  return recortarForma(geometria, VERTICES_POR_FIGURA_DEL_PLANO, simplificar);
}

/** Cuánto le toca a cada figura de un plano con `figuras` parcelas dibujadas. */
export const verticesPorFigura = (figuras: number): number =>
  Math.min(VERTICES_POR_FIGURA_DEL_PLANO, Math.floor(VERTICES_POR_PLANO / Math.max(figuras, 1)));
