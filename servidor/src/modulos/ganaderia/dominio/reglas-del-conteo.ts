import { esCategoriaDe } from './categorias.js';
import type { AlcanceDeConteo } from './conteo.js';
import { PROPIEDADES } from './datos-del-animal.js';
import type { LineaDeConteo } from './diferencias-de-conteo.js';
import { ConteoInvalido } from './errores-de-conteos.js';
import { esEspecie } from './especies.js';

const MAXIMO_DE_LINEAS = 1000;
const MAXIMO_DE_CABEZAS = 1000000;

const llaveDe = (l: LineaDeConteo): string =>
  [l.parcelaId, l.especie, l.loteId, l.categoria, l.propiedad].map((parte) => parte ?? '-').join('|');

function exigirLineaValida(linea: LineaDeConteo): void {
  if (!esEspecie(linea.especie)) throw new ConteoInvalido(`La especie «${linea.especie}» no existe.`);
  if (!esCategoriaDe(linea.especie, linea.categoria))
    throw new ConteoInvalido(`La categoría «${linea.categoria}» no es de la especie ${linea.especie}.`);
  if (!(PROPIEDADES as readonly string[]).includes(linea.propiedad))
    throw new ConteoInvalido(`La propiedad «${linea.propiedad}» no existe.`);
  const cabezas = linea.cabezasContadas;
  if (!Number.isInteger(cabezas) || cabezas < 0 || cabezas > MAXIMO_DE_CABEZAS)
    throw new ConteoInvalido('Las cabezas contadas son un número entero de 0 en adelante.');
}

/**
 * Las líneas de un conteo: cada una con especie, categoría y propiedad válidas y cabezas enteras desde cero, y ningún
 * corte repetido. En un conteo por finca ninguna lleva potrero; en uno por potrero, la línea sin potrero es el corte
 * «Sin potrero».
 * @throws ConteoInvalido si alguna regla no se cumple.
 */
export function exigirLineasValidas(lineas: readonly LineaDeConteo[], alcance: AlcanceDeConteo): void {
  if (lineas.length > MAXIMO_DE_LINEAS) throw new ConteoInvalido('Un conteo lleva hasta 1,000 líneas.');
  lineas.forEach(exigirLineaValida);
  if (new Set(lineas.map(llaveDe)).size !== lineas.length)
    throw new ConteoInvalido('Hay un corte repetido: especie, categoría, propiedad y potrero se cuentan una sola vez.');
  if (alcance === 'finca' && lineas.some((l) => l.parcelaId !== null))
    throw new ConteoInvalido('En un conteo por finca las líneas no llevan potrero.');
}
