/** El plano de toda la finca: filtros, figuras y la vista que se acerca y se mueve. Sin Vue. */
import type { ParcelaDelPlano, PlanoDeLocalidad, Posicion } from '../../servicios/dibujos.api';
import { ETIQUETAS_DE_USO, etiquetaDe } from '../reportes/etiquetas-de-parcelas';
import { enLienzo, lienzoDe, trazo, type Lienzo } from './trazos';

export interface FiltrosDelPlano {
  nivel: number | null;
  tipo: string | null;
  uso: string | null;
}

export const SIN_FILTROS_DE_PLANO: FiltrosDelPlano = { nivel: null, tipo: null, uso: null };
export const SIN_USO = 'sin_uso';

export const nombreDelUso = (uso: string | null): string => etiquetaDe(ETIQUETAS_DE_USO, uso ?? SIN_USO);

export function filtrar(parcelas: ParcelaDelPlano[], { nivel, tipo, uso }: FiltrosDelPlano): ParcelaDelPlano[] {
  return parcelas.filter(
    (p) =>
      (nivel === null || p.nivel === nivel) &&
      (tipo === null || p.tipoNombre === tipo) &&
      (uso === null || (p.usoVigente ?? SIN_USO) === uso),
  );
}

const porTexto = <T extends { texto: string }>(opciones: T[]): T[] =>
  opciones.sort((a, b) => a.texto.localeCompare(b.texto, 'es'));

/** Solo se ofrece lo que hay en el plano, ordenado por nombre. */
export function opcionesDelPlano(parcelas: ParcelaDelPlano[]) {
  const distintos = <T>(lista: T[]) => [...new Set(lista)];
  return {
    niveles: porTexto(distintos(parcelas.map((p) => p.nivel)).map((n) => ({ valor: n, texto: `Nivel ${n}` }))),
    tipos: porTexto(distintos(parcelas.map((p) => p.tipoNombre)).map((t) => ({ valor: t, texto: t }))),
    usos: porTexto(
      distintos(parcelas.map((p) => p.usoVigente ?? SIN_USO)).map((u) => ({ valor: u, texto: nombreDelUso(u) })),
    ),
  };
}

const contornos = ({ geometria }: ParcelaDelPlano): Posicion[][] =>
  geometria.coordinates.map((parte) => (parte[0] ?? []).slice(0, -1));

export const lienzoDelPlano = ({ parcelas }: PlanoDeLocalidad): Lienzo | null =>
  lienzoDe(parcelas.flatMap((p) => contornos(p).flat()));

export interface FiguraDibujada {
  parcela: ParcelaDelPlano;
  trazo: string;
  /** Las madres van en contorno y las demás rellenas. */
  esMadre: boolean;
  centro: { x: number; y: number };
}

/** El centro del área (no el promedio de los vértices, que se carga hacia las orillas con muchos puntos). */
function centroDeArea(puntos: { x: number; y: number }[]): { x: number; y: number } {
  let doble = 0;
  let x = 0;
  let y = 0;
  puntos.forEach((a, i) => {
    const b = puntos[(i + 1) % puntos.length]!;
    const cruz = a.x * b.y - b.x * a.y;
    doble += cruz;
    x += (a.x + b.x) * cruz;
    y += (a.y + b.y) * cruz;
  });
  return doble === 0 ? { ...puntos[0]! } : { x: x / (3 * doble), y: y / (3 * doble) };
}

export function figurasDelPlano(parcelas: ParcelaDelPlano[], lienzo: Lienzo): FiguraDibujada[] {
  const madres = new Set(parcelas.map((p) => p.madreId));
  const figuras = parcelas.map((parcela) => {
    const anillos = parcela.geometria.coordinates.flatMap((parte) => parte.map((anillo) => anillo.slice(0, -1)));
    const puntos = enLienzo(contornos(parcela)[0] ?? [], lienzo);
    const centro = centroDeArea(puntos);
    const dibujo = anillos.map((anillo) => trazo(anillo, lienzo, true)).join(' ');
    return { parcela, trazo: dibujo, esMadre: madres.has(parcela.parcelaId), centro };
  });
  // Las madres primero, para que sus hijas queden encima y se puedan tocar.
  return figuras.sort((a, b) => Number(b.esMadre) - Number(a.esMadre));
}

export interface Vista {
  minX: number;
  minY: number;
  ancho: number;
  alto: number;
}

/** Acercar (factor < 1) o alejar dejando quieto el punto `centro`; con topes para no perderse. */
export function acercar(vista: Vista, factor: number, base: Vista = vista): Vista {
  const centro = puntoCentral(vista);
  const ancho = Math.min(Math.max(vista.ancho * factor, base.ancho / 20), base.ancho * 2);
  const real = ancho / vista.ancho;
  return {
    minX: centro.x - (centro.x - vista.minX) * real,
    minY: centro.y - (centro.y - vista.minY) * real,
    ancho,
    alto: vista.alto * real,
  };
}

export const puntoCentral = ({ minX, minY, ancho, alto }: Vista) => ({ x: minX + ancho / 2, y: minY + alto / 2 });

export const mover = (vista: Vista, dx: number, dy: number): Vista => ({
  ...vista,
  minX: vista.minX + dx,
  minY: vista.minY + dy,
});

/** Las localidades que tienen parcelas, ordenadas por nombre. */
export function localidadesDe(parcelas: { localidadId: string; localidadNombre: string }[]) {
  const porId = new Map(parcelas.map((p) => [p.localidadId, p.localidadNombre]));
  return porTexto([...porId].map(([valor, texto]) => ({ valor, texto })));
}

/** El plano sin ninguna parcela: a quien no puede crearlas no se le pide que las registre. */
export const textoSinParcelas = (puedeCrear: boolean): { titulo: string; descripcion: string } =>
  puedeCrear
    ? {
        titulo: 'Todavía no hay parcelas',
        descripcion: 'Registre las parcelas de su finca; después podrá dibujarlas caminando.',
      }
    : {
        titulo: 'No hay parcelas para mostrarle',
        descripcion: 'No tiene ninguna asignada o todavía no se han registrado. Pida que le asignen las suyas.',
      };
