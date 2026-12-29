/** Lo que se ve de un terreno leído de un archivo o de una tabla, y lo que se manda al guardarlo. Sin Vue. */
import { formatearCantidad } from '@/modulos/core/utilidades/formato';
import type { FiguraLeida, KmlLeido, NuevoDibujo, Posicion, SistemaPlano } from '../../servicios/dibujos.api';
import {
  SuperficieNoConvertible,
  aCentesimasDeM2,
  textoACentesimas,
  type UnidadDeSuperficie,
} from '../superficie/edicion-de-superficie';
import type { AjustesDeSuperficie } from '../superficie/unidades-de-superficie';

export const MAXIMO_DE_KML_BYTES = 1024 * 1024;
/** Más allá, el terreno seguramente no es el de esta parcela (el mismo tope de los avisos del servidor). */
export const LEJOS_DEL_PUNTO_M = 5_000;

/** Lo que se puede saber antes de subirlo; el servidor lo revisa otra vez. */
export function problemaDelArchivo({ name, size }: { name: string; size: number }): string | null {
  if (/\.kmz$/i.test(name)) return 'Este archivo es un KMZ: ábralo en Google Earth y guárdelo como KML.';
  if (!/\.kml$/i.test(name)) return 'Elija un archivo KML (termina en .kml).';
  if (size > MAXIMO_DE_KML_BYTES) return 'El archivo pesa más de 1 MB: en Google Earth guarde solo el terreno.';
  return null;
}

export interface TerrenoDelArchivo {
  indice: number;
  nombre: string;
  figura: FiguraLeida;
}

/** Con el nombre que traen (o un número) y ordenados por él. */
export const terrenosDe = (figuras: FiguraLeida[]): TerrenoDelArchivo[] =>
  figuras
    .map((figura, indice) => ({ indice, figura, nombre: figura.nombre ?? `Terreno ${indice + 1}` }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { numeric: true }));

export function textoDeDistancia(distanciaM: number | null): string {
  if (distanciaM === null) return 'La parcela no tiene punto en el mapa: no se puede comprobar dónde queda.';
  const cuanto =
    distanciaM < 1000
      ? formatearCantidad(distanciaM, 'm', 0)
      : formatearCantidad(distanciaM / 1000, 'km', distanciaM < 10_000 ? 1 : 0);
  return `Queda a ${cuanto} del punto de la parcela.`;
}

export interface Comparacion {
  texto: string;
  /** Difiere lo suficiente para revisar antes de guardar. */
  revisar: boolean;
}

/** El área calculada contra la impresa en el plano en papel, escrita en la unidad de la empresa. */
export function compararConElPlano(areaM2: string, escrito: string, ajustes: AjustesDeSuperficie): Comparacion | null {
  if (!escrito.trim()) return null;
  const unidad = ajustes.unidadParaMostrar as UnidadDeSuperficie;
  const varas = unidad === 'cuerda' ? ajustes.varasPorLadoDeCuerda : null;
  let papel: number;
  try {
    papel = aCentesimasDeM2(escrito, { unidad, varasPorLadoDeCuerda: varas }, ajustes.factores);
  } catch (error) {
    if (!(error instanceof SuperficieNoConvertible)) throw error;
    return { texto: error.message, revisar: true };
  }
  const diferencia = ((textoACentesimas(areaM2) - papel) / papel) * 100;
  if (Math.abs(diferencia) < 0.05) return { texto: 'Coincide con el plano.', revisar: false };
  const cuanto = formatearCantidad(Math.abs(diferencia), '%', 1);
  return {
    texto: `El dibujo mide ${cuanto} ${diferencia > 0 ? 'más' : 'menos'} que el plano.`,
    revisar: Math.abs(diferencia) > 1,
  };
}

/** Lo que el usuario escribe al revisar. */
export interface DatosDelLevantado {
  hechoEl: string;
  realizadoPor: string;
}

type Comunes = Pick<NuevoDibujo, 'claveDeIdempotencia' | 'geometria'> & DatosDelLevantado;

/** Un dibujo que no se caminó: sin esquinas, precisiones ni cierre. */
const sinCaminata = ({ realizadoPor, ...resto }: Comunes) => ({
  ...resto,
  realizadoPor: realizadoPor.trim() || null,
  esquinas: null,
  precision: null,
  errorDeCierreM: null,
});

export const dibujoDeArchivo = (
  comunes: Comunes,
  { nombreDeArchivo, huellaDeArchivo }: Pick<KmlLeido, 'nombreDeArchivo' | 'huellaDeArchivo'>,
): NuevoDibujo => ({
  ...sinCaminata(comunes),
  metodo: 'archivo',
  sistemaDeOrigen: 'wgs84',
  formatoDeArchivo: 'kml',
  nombreDeArchivo,
  huellaDeArchivo,
});

export const dibujoDeTabla = (comunes: Comunes, sistemaDeOrigen: SistemaPlano): NuevoDibujo => ({
  ...sinCaminata(comunes),
  metodo: 'tabla',
  sistemaDeOrigen,
});

export const anillosDe = (geometria: Posicion[][][]): Posicion[][] => geometria.flat().map((a) => a.slice(0, -1));
