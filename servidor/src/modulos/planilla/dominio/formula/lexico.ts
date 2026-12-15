import { FormulaInvalida } from '../errores-de-concepto.js';
import { LIMITES_DE_FORMULA } from './vocabulario.js';

export interface Ficha {
  tipo: 'numero' | 'palabra' | 'simbolo' | 'fin';
  texto: string;
  posicion: number;
}

const SIMBOLOS_DE_UNO = '+-*/(),>=<';
const SIMBOLOS_DE_DOS = ['>=', '<='];
const esDigito = (c: string) => c >= '0' && c <= '9';
const esLetra = (c: string) => (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || c === '_';

/** Hasta dónde llega lo que empieza en `desde` mientras `sigue` lo acepte (recorrido simple, sin expresiones regulares). */
function hasta(texto: string, desde: number, sigue: (c: string) => boolean): number {
  let fin = desde;
  while (fin < texto.length && sigue(texto.charAt(fin))) fin += 1;
  return fin;
}

/** Un número: dígitos y, si hay punto, más dígitos. */
function leerNumero(texto: string, desde: number): Ficha {
  let fin = hasta(texto, desde, esDigito);
  if (texto.charAt(fin) === '.') fin = hasta(texto, fin + 1, esDigito);
  return { tipo: 'numero', texto: texto.slice(desde, fin), posicion: desde };
}

/** Una palabra; `param.clave` se lee junta, como una sola palabra. */
function leerPalabra(texto: string, desde: number): Ficha {
  const esDeNombre = (c: string) => esLetra(c) || esDigito(c);
  let fin = hasta(texto, desde, esDeNombre);
  if (texto.slice(desde, fin) === 'param' && texto.charAt(fin) === '.') fin = hasta(texto, fin + 1, esDeNombre);
  return { tipo: 'palabra', texto: texto.slice(desde, fin), posicion: desde };
}

function leerSimbolo(texto: string, desde: number): Ficha {
  const dos = texto.slice(desde, desde + 2);
  if (SIMBOLOS_DE_DOS.includes(dos)) return { tipo: 'simbolo', texto: dos, posicion: desde };
  return { tipo: 'simbolo', texto: texto.charAt(desde), posicion: desde };
}

function leerFicha(texto: string, desde: number): Ficha {
  const c = texto.charAt(desde);
  if (esDigito(c)) return leerNumero(texto, desde);
  if (esLetra(c)) return leerPalabra(texto, desde);
  if (SIMBOLOS_DE_UNO.includes(c)) return leerSimbolo(texto, desde);
  throw new FormulaInvalida(`El carácter «${c}» (posición ${desde + 1}) no se admite en una fórmula.`);
}

/**
 * Parte el texto en fichas, a mano y de una sola pasada (sin expresiones regulares con retroceso, S8). Corta por el largo
 * antes de leer.
 * @throws FormulaInvalida si el texto es muy largo o trae un carácter que no se admite.
 */
export function fichasDe(texto: string): Ficha[] {
  if (texto.length > LIMITES_DE_FORMULA.caracteres) {
    throw new FormulaInvalida(`La fórmula admite hasta ${LIMITES_DE_FORMULA.caracteres} caracteres.`);
  }
  const fichas: Ficha[] = [];
  let posicion = 0;
  while (posicion < texto.length) {
    if (texto.charAt(posicion).trim() === '') {
      posicion += 1;
      continue;
    }
    const ficha = leerFicha(texto, posicion);
    fichas.push(ficha);
    posicion += ficha.texto.length;
  }
  fichas.push({ tipo: 'fin', texto: '', posicion: texto.length });
  return fichas;
}
