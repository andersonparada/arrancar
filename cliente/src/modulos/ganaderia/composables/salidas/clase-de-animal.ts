import type { Sexo } from '../../servicios/animales.api';
import { categoriasPara, nombreDeCategoria } from '../animales/textos-de-animales';
import type { Especie } from '../especies';

/** Qué es un animal comprado (vaca, novillo, cría de burro hembra…): su categoría, que ya dice el sexo. */
export interface ClaseDeAnimal {
  sexo: Sexo;
  categoria: string;
}

const CASTRADOS: readonly string[] = ['novillo', 'capon', 'castrado'];

/** El novillo, el capón y el macho cabrío castrado ya vienen castrados: así no queda la duda en su ficha. */
export const vieneCastrado = (categoria: string | null): boolean => categoria !== null && CASTRADOS.includes(categoria);

const claveDe = ({ sexo, categoria }: ClaseDeAnimal): string => `${sexo}:${categoria}`;

/** Las opciones de «Qué es»: hembras y luego machos. Si las dos se llaman igual (cría de burro), dice el sexo. */
export function opcionesDeClase(especie: Especie): { valor: string; texto: string }[] {
  const machos = categoriasPara(especie, 'macho');
  const hembras = categoriasPara(especie, 'hembra');
  const opcion = (sexo: Sexo, delOtroSexo: string[]) => (categoria: string) => ({
    valor: claveDe({ sexo, categoria }),
    texto: `${nombreDeCategoria(categoria)}${delOtroSexo.includes(categoria) ? ` (${sexo})` : ''}`,
  });
  return [...hembras.map(opcion('hembra', machos)), ...machos.map(opcion('macho', hembras))];
}

/** Lo elegido en el selector; `null` si aún no se elige. */
export function claseElegida(valor: string | null): ClaseDeAnimal | null {
  if (!valor) return null;
  const [sexo, categoria] = valor.split(':') as [Sexo, string];
  return { sexo, categoria };
}

export const valorDeClase = (clase: { sexo: Sexo; categoria: string | null }): string | null =>
  clase.categoria === null ? null : claveDe({ sexo: clase.sexo, categoria: clase.categoria });
