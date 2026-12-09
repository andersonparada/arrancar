import { DatoInvalido } from '../../core/compartido/dominio/errores.js';
import type { IdentificacionDelAnimal } from './datos-del-animal.js';

/** El arete de la finca: letras mayúsculas, dígitos y guiones, de 1 a 20 caracteres. */
export const FORMA_DEL_ARETE = /^[A-Z0-9-]{1,20}$/;

/** El DIIO oficial: de 6 a 15 dígitos (formato por confirmar con el manual del SINART). */
export const FORMA_DEL_DIIO = /^[0-9]{6,15}$/;

export class AreteInvalido extends DatoInvalido {
  readonly codigo = 'arete_invalido';
}

export class DiioInvalido extends DatoInvalido {
  readonly codigo = 'diio_invalido';
}

/** Solo las crías nacidas en la finca pueden estar sin arete (se arete días o semanas después). */
export class AreteObligatorio extends DatoInvalido {
  readonly codigo = 'arete_obligatorio';
}

/** Las crías nacidas en la finca (origen `nacimiento`, desde GAN-6) son las únicas que pueden estar sin arete. */
export const nacioEnLaFinca = (origen: string): boolean => origen === 'nacimiento';

/** El arete se escribe en mayúsculas; quien lo capture en minúsculas no debería tropezar. */
export const normalizarArete = (arete: string | null): string | null => arete?.trim().toUpperCase() || null;

function areteValido(entrada: string | null, puedeFaltar: boolean): string | null {
  const arete = normalizarArete(entrada);
  if (arete === null && !puedeFaltar) throw new AreteObligatorio('El arete es obligatorio.');
  if (arete !== null && !FORMA_DEL_ARETE.test(arete))
    throw new AreteInvalido('El arete lleva letras mayúsculas, números y guiones, de 1 a 20 caracteres.');
  return arete;
}

function diioValido(entrada: string | null): string | null {
  const diio = entrada?.trim() || null;
  if (diio !== null && !FORMA_DEL_DIIO.test(diio)) throw new DiioInvalido('El DIIO lleva de 6 a 15 dígitos.');
  return diio;
}

/**
 * Devuelve la identificación normalizada; `puedeFaltarElArete` es de las crías nacidas en la finca.
 * @throws AreteObligatorio si falta el arete y no puede faltar.
 * @throws AreteInvalido o DiioInvalido si no tienen la forma correcta.
 */
export function identificacionValida(
  identificacion: IdentificacionDelAnimal,
  puedeFaltarElArete: boolean,
): IdentificacionDelAnimal {
  return { arete: areteValido(identificacion.arete, puedeFaltarElArete), diio: diioValido(identificacion.diio) };
}
