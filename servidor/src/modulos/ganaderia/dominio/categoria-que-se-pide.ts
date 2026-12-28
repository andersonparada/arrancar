import { CategoriaObligatoria } from './errores-de-animales.js';
import { nombreDeCategoria } from './nombres-de-categoria.js';

/** La hembra que propone la edad pudo haber parido: la clave es esa propuesta y el valor, la que ya parió. */
const PUDO_HABER_PARIDO: Readonly<Record<string, string>> = {
  novilla: 'vaca',
  primeriza: 'cerda',
  borrega: 'oveja',
  cabra_de_reemplazo: 'cabra',
};

function preguntaPorLaDuda(propuesta: string): string | null {
  if (propuesta === 'torete')
    return 'Escriba la categoría: por la edad no se sabe si es de monta. Si es de monta es «Toro»; si no, «Torete». Si está castrado, márquelo como castrado y es «Novillo».';
  const parida = PUDO_HABER_PARIDO[propuesta];
  if (!parida) return null;
  return `Escriba la categoría: por la edad no se sabe si ya parió. Si ya parió es «${nombreDeCategoria(parida)}»; si no, «${nombreDeCategoria(propuesta)}».`;
}

/**
 * La categoría propuesta solo vale cuando la edad basta para saberla. Una hembra que pudo haber parido o un macho
 * entero que pudo ser toro los dice la persona.
 * @throws CategoriaObligatoria si no hay propuesta o la propuesta deja esa duda.
 */
export function categoriaSinDuda(propuesta: string | null): string {
  if (propuesta === null)
    throw new CategoriaObligatoria('Elija la categoría o escriba la fecha de nacimiento.', { campo: 'categoria' });
  const pregunta = preguntaPorLaDuda(propuesta);
  if (pregunta) throw new CategoriaObligatoria(pregunta, { campo: 'categoria' });
  return propuesta;
}
