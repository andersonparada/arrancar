/**
 * Avisos entre vecinas y con la madre (§3): un dibujo que se sale o se encima más que la suma de sus precisiones. No se
 * calcula el área encimada (exige recortar polígonos): se revisan las esquinas, el centro de cada lado y el de la figura.
 */
import { aPlano, dentroDe, distanciaAlSegmento, origenDe, siguiente, type AnilloPlano } from './plano.js';
import type { MultiPoligono } from './geometria.js';
import { indicesSimplificados, unoDeCadaTantos } from './simplificacion.js';
import type { Punto } from './proyeccion.js';

/** Sin precisión (archivo o tabla) se tolera un metro. */
const TOLERANCIA_SIN_PRECISION_M = 1;
/** Para avisar basta una forma gruesa: el costo de comparar dos figuras crece con el producto de sus vértices. */
const MAXIMO_DE_VERTICES_POR_FIGURA = 200;
/** Operaciones de punto contra lado en toda la finca (menos de medio segundo): la mitad para preparar, a lo sumo. */
export const PRESUPUESTO_DE_COMPARACIONES = 4_000_000;
/** Figuras amontonadas dan un aviso por cada par: la respuesta también se acota. */
export const MAXIMO_DE_AVISOS = 500;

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

export interface RevisionDelPlano {
  avisos: AvisoDelPlano[];
  /** Se agotó el presupuesto o hay más avisos de los que se informan. */
  revisionIncompleta: boolean;
}

interface Presupuesto {
  resta: number;
  agotado: boolean;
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

/**
 * Quita detalle hasta caber en el tope; si aun así sobra, toma un vértice de cada tantos. Primero se acota al doble del
 * tope, y sin presupuesto para simplificar se toma uno de cada tantos directamente.
 */
function acotar(anillo: AnilloPlano, tope: number, preparacion: Presupuesto): AnilloPlano {
  if (anillo.length <= tope) return anillo;
  let corto = unoDeCadaTantos(anillo, tope * 2);
  if (!descontar(preparacion, corto.length ** 2)) return unoDeCadaTantos(corto, tope);
  for (const tolerancia of [2, 8, 32]) {
    if (corto.length <= tope) return corto;
    const previo = corto;
    corto = indicesSimplificados(previo, tolerancia).map((i) => previo[i] as Punto);
  }
  return unoDeCadaTantos(corto, tope);
}

function preparar(figura: FiguraDelPlano, origen: Punto, preparacion: Presupuesto): Preparada {
  const partes = figura.geometria.coordinates;
  const tope = Math.max(Math.floor(MAXIMO_DE_VERTICES_POR_FIGURA / partes.length), 8);
  const contornos = partes.map((parte) => acotar(aPlano((parte[0] ?? []).slice(0, -1), origen), tope, preparacion));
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

const vertices = ({ contornos }: Preparada): number => contornos.reduce((suma, anillo) => suma + anillo.length, 0);

function descontar(presupuesto: Presupuesto, costo: number): boolean {
  if (costo > presupuesto.resta) {
    presupuesto.agotado = true;
    return false;
  }
  presupuesto.resta -= costo;
  return true;
}

/** Descuenta lo que cuesta comparar las dos; `false` si ya no alcanza. */
function alcanza(presupuesto: Presupuesto, una: Preparada, otra: Preparada): boolean {
  return descontar(presupuesto, una.muestras.length * vertices(otra) + otra.muestras.length * vertices(una));
}

const seEnciman = (una: Preparada, otra: Preparada, presupuesto: Presupuesto): boolean =>
  !separadas(una, otra) &&
  alcanza(presupuesto, una, otra) &&
  (pasaElBorde(una, otra, 'dentro') || pasaElBorde(otra, una, 'dentro'));

/** Vecinas son las hijas de una misma madre (o las de primer nivel entre sí). */
function avisosDeVecinas(figuras: Preparada[], presupuesto: Presupuesto): AvisoDelPlano[] {
  return figuras.flatMap((una, i) =>
    figuras
      .slice(i + 1)
      .filter((otra) => otra.madreId === una.madreId && seEnciman(una, otra, presupuesto))
      .map((otra) => ({ parcelaId: una.parcelaId, mensaje: `${una.codigo} se encima con ${otra.codigo}.` })),
  );
}

function avisosDeSalida(figuras: Preparada[], presupuesto: Presupuesto): AvisoDelPlano[] {
  const porId = new Map(figuras.map((figura) => [figura.parcelaId, figura]));
  return figuras.flatMap((hija) => {
    const madre = hija.madreId ? porId.get(hija.madreId) : undefined;
    if (!madre || !alcanza(presupuesto, hija, madre) || !pasaElBorde(hija, madre, 'fuera')) return [];
    return [{ parcelaId: hija.parcelaId, mensaje: `${hija.codigo} se sale de ${madre.codigo}.` }];
  });
}

export function avisosDelPlano(figuras: FiguraDelPlano[], tope = PRESUPUESTO_DE_COMPARACIONES): RevisionDelPlano {
  const primero = figuras[0]?.geometria.coordinates[0]?.[0]?.[0];
  if (!primero) return { avisos: [], revisionIncompleta: false };
  const origen = origenDe(primero);
  const preparacion = { resta: tope / 2, agotado: false };
  const preparadas = figuras.map((figura) => preparar(figura, origen, preparacion));
  // Lo que no se gastó preparando queda para comparar; preparar más grueso no deja la revisión incompleta.
  const presupuesto = { resta: tope / 2 + preparacion.resta, agotado: false };
  const avisos = [...avisosDeSalida(preparadas, presupuesto), ...avisosDeVecinas(preparadas, presupuesto)];
  const sobran = avisos.length > MAXIMO_DE_AVISOS;
  return { avisos: avisos.slice(0, MAXIMO_DE_AVISOS), revisionIncompleta: presupuesto.agotado || sobran };
}
