/**
 * Los nombres de unidad del catálogo vienen en singular y con mayúscula («Litro»); aquí se escriben como se habla:
 * «100 litros», «1 libra», «toneladas métricas», «sacos de 100 lb». Las siglas («lb», «ml») quedan como están.
 */

const VOCALES = /[aeiouáéíóú]/i;
/** Desde aquí ya no se pluraliza: «saco de 100», «botella 750 ml». */
const COMPLEMENTO = /^(de|del|por|para|con|x)$|^[\d(]/i;

/** «Queso fresco» → «queso fresco»; lo que trae otras mayúsculas («Queso Chancol», «ML») queda igual. */
export function enFrase(texto: string): string {
  const resto = texto.slice(1);
  return resto === resto.toLowerCase() ? texto.toLowerCase() : texto;
}

const esSigla = (palabra: string): boolean => !VOCALES.test(palabra) || palabra.length < 3;

const SIN_ACENTO: Record<string, string> = { á: 'a', é: 'e', í: 'i', ó: 'o', ú: 'u' };

function pluralDePalabra(palabra: string): string {
  if (esSigla(palabra) || /[sx]$/.test(palabra)) return palabra;
  const aguda = /([áéíóú])n$/.exec(palabra);
  if (aguda) return `${palabra.slice(0, -2)}${SIN_ACENTO[aguda[1]!]}nes`;
  if (palabra.endsWith('z')) return `${palabra.slice(0, -1)}ces`;
  return /[lrndjy]$/.test(palabra) ? `${palabra}es` : `${palabra}s`;
}

export const unidadEnSingular = (nombre: string): string => enFrase(nombre);

export function unidadEnPlural(nombre: string): string {
  const palabras = enFrase(nombre).split(' ');
  const corte = palabras.findIndex((palabra) => COMPLEMENTO.test(palabra));
  const hasta = corte < 0 ? palabras.length : corte;
  return palabras.map((palabra, i) => (i < hasta ? pluralDePalabra(palabra) : palabra)).join(' ');
}

/** «1 libra», «0.5 libras», «100 litros»: el nombre que corresponde a esa cantidad. */
export const unidadSegun = (cantidad: string | number, nombre: string): string =>
  Number(cantidad) === 1 ? unidadEnSingular(nombre) : unidadEnPlural(nombre);

const esFemenina = (nombre: string): boolean => /(a|ad|ión)$/i.test(nombre.split(' ')[0] ?? '');

export const cuantos = (nombre: string): 'Cuántos' | 'Cuántas' => (esFemenina(nombre) ? 'Cuántas' : 'Cuántos');

export const losDe = (nombre: string): 'los' | 'las' => (esFemenina(nombre) ? 'las' : 'los');
