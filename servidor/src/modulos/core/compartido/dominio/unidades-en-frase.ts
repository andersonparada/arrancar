/**
 * Los nombres de unidad del catálogo vienen en singular y con mayúscula («Litro»); en una frase se escriben como se
 * habla: «20.5 litros», «1 libra», «sacos de 100 lb». Las siglas («lb», «ml») quedan como están. El cliente hace lo
 * mismo en sus pantallas.
 */
const VOCALES = /[aeiouáéíóú]/i;
/** Desde aquí ya no se pluraliza: «saco de 100», «botella 750 ml». */
const COMPLEMENTO = /^(de|del|por|para|con|x)$|^[\d(]/i;
const SIN_ACENTO: Record<string, string> = { á: 'a', é: 'e', í: 'i', ó: 'o', ú: 'u' };

/** «Queso fresco» → «queso fresco»; lo que trae otras mayúsculas («ML») queda igual. */
export function enFrase(texto: string): string {
  const resto = texto.slice(1);
  return resto === resto.toLowerCase() ? texto.toLowerCase() : texto;
}

function pluralDePalabra(palabra: string): string {
  if (!VOCALES.test(palabra) || palabra.length < 3 || /[sx]$/.test(palabra)) return palabra;
  const aguda = /([áéíóú])n$/.exec(palabra);
  if (aguda) return `${palabra.slice(0, -2)}${SIN_ACENTO[aguda[1]!]}nes`;
  if (palabra.endsWith('z')) return `${palabra.slice(0, -1)}ces`;
  return /[lrndjy]$/.test(palabra) ? `${palabra}es` : `${palabra}s`;
}

export function unidadEnPlural(nombre: string): string {
  const palabras = enFrase(nombre).split(' ');
  const corte = palabras.findIndex((palabra) => COMPLEMENTO.test(palabra));
  const hasta = corte < 0 ? palabras.length : corte;
  return palabras.map((palabra, i) => (i < hasta ? pluralDePalabra(palabra) : palabra)).join(' ');
}

/** El nombre que corresponde a esa cantidad. */
export const unidadSegun = (cantidad: number, nombre: string): string =>
  cantidad === 1 ? enFrase(nombre) : unidadEnPlural(nombre);
