/**
 * Avisos entre vecinas y con la madre (§3): un dibujo que se sale o se encima más que la suma de sus precisiones. No se
 * calcula el área encimada (exige recortar polígonos): se revisan las esquinas, el centro de cada lado y el de la figura.
 */
import { aPlano, dentroDe, distanciaAlSegmento, origenDe, siguiente, type AnilloPlano } from './plano.js';
import type { MultiPoligono } from './geometria.js';
import type { Punto } from './proyeccion.js';

/** Sin precisión (archivo o tabla) se tolera un metro. */
const TOLERANCIA_SIN_PRECISION_M = 1;

export interface FiguraDelPlano {
  parcelaId: string;
  madreId: string | null;
  codigo: string;
  precisionM: number | null;
  geometria: MultiPoligono;
}

export interface AvisoDelPlano {
  parcelaId: string;
  mensaje: string;
}

interface Preparada extends FiguraDelPlano {
  contornos: AnilloPlano[];
  muestras: Punto[];
  caja: { minX: number; maxX: number; minY: number; maxY: number };
}

/** Las esquinas, el centro de cada lado y el promedio de las esquinas. */
function muestrasDe(anillo: AnilloPlano): Punto[] {
  const medios = anillo.map((p, i) => ({
    x: (p.x + siguiente(anillo, i).x) / 2,
    y: (p.y + siguiente(anillo, i).y) / 2,
  }));
  const centro = {
    x: anillo.reduce((s, p) => s + p.x, 0) / anillo.length,
    y: anillo.reduce((s, p) => s + p.y, 0) / anillo.length,
  };
  return [...anillo, ...medios, ...(dentroDe(centro, anillo) ? [centro] : [])];
}

function preparar(figura: FiguraDelPlano, origen: Punto): Preparada {
  const contornos = figura.geometria.coordinates.map((parte) => aPlano((parte[0] ?? []).slice(0, -1), origen));
  const puntos = contornos.flat();
  const xs = puntos.map(({ x }) => x);
  const ys = puntos.map(({ y }) => y);
  const caja = { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
  return { ...figura, contornos, muestras: contornos.flatMap(muestrasDe), caja };
}

const alBorde = (p: Punto, anillo: AnilloPlano): number =>
  Math.min(...anillo.map((a, i) => distanciaAlSegmento(p, a, siguiente(anillo, i))));

/** ¿Algún punto de `una` queda del lado indicado de `otra`, a más de la tolerancia de su borde? */
function pasaElBorde(una: Preparada, otra: Preparada, hacia: 'dentro' | 'fuera'): boolean {
  const tolerancia = (una.precisionM ?? TOLERANCIA_SIN_PRECISION_M) + (otra.precisionM ?? TOLERANCIA_SIN_PRECISION_M);
  return una.muestras.some((punto) => {
    const dentro = otra.contornos.some((anillo) => dentroDe(punto, anillo));
    if (dentro !== (hacia === 'dentro')) return false;
    return Math.min(...otra.contornos.map((anillo) => alBorde(punto, anillo))) > tolerancia;
  });
}

const separadas = ({ caja: a }: Preparada, { caja: b }: Preparada): boolean =>
  a.minX > b.maxX || b.minX > a.maxX || a.minY > b.maxY || b.minY > a.maxY;

const seEnciman = (una: Preparada, otra: Preparada): boolean =>
  !separadas(una, otra) && (pasaElBorde(una, otra, 'dentro') || pasaElBorde(otra, una, 'dentro'));

/** Vecinas son las hijas de una misma madre (o las de primer nivel entre sí). */
function avisosDeVecinas(figuras: Preparada[]): AvisoDelPlano[] {
  return figuras.flatMap((una, i) =>
    figuras
      .slice(i + 1)
      .filter((otra) => otra.madreId === una.madreId && seEnciman(una, otra))
      .map((otra) => ({ parcelaId: una.parcelaId, mensaje: `${una.codigo} se encima con ${otra.codigo}.` })),
  );
}

function avisosDeSalida(figuras: Preparada[]): AvisoDelPlano[] {
  const porId = new Map(figuras.map((figura) => [figura.parcelaId, figura]));
  return figuras.flatMap((hija) => {
    const madre = hija.madreId ? porId.get(hija.madreId) : undefined;
    if (!madre || !pasaElBorde(hija, madre, 'fuera')) return [];
    return [{ parcelaId: hija.parcelaId, mensaje: `${hija.codigo} se sale de ${madre.codigo}.` }];
  });
}

export function avisosDelPlano(figuras: FiguraDelPlano[]): AvisoDelPlano[] {
  const primero = figuras[0]?.geometria.coordinates[0]?.[0]?.[0];
  if (!primero) return [];
  const origen = origenDe(primero);
  const preparadas = figuras.map((figura) => preparar(figura, origen));
  return [...avisosDeSalida(preparadas), ...avisosDeVecinas(preparadas)];
}
