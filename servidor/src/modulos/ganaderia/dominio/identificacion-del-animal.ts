import { DatoInvalido } from '../../core/compartido/dominio/errores.js';
import type { IdentificacionDelAnimal } from './datos-del-animal.js';
import type { Especie } from './especies.js';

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

/** Sin arete solo pueden estar las crías nacidas en la finca y los caballos, burros y mulas que tienen nombre. */
export class AreteObligatorio extends DatoInvalido {
  readonly codigo = 'arete_obligatorio';
}

/** Las crías nacidas en la finca (origen `nacimiento`, desde GAN-6) son las únicas que pueden estar sin arete. */
export const nacioEnLaFinca = (origen: string): boolean => origen === 'nacimiento';

/** Las especies que se pueden llamar por su nombre en vez de arete. */
export const ESPECIES_CON_NOMBRE = ['equino', 'asnal', 'mular'] as const satisfies readonly Especie[];

/** Lo que decide si al animal le puede faltar el arete. */
export interface DatosParaExigirArete {
  origen: string;
  especie: Especie;
  nombre: string | null;
}

export const seLlamaPorNombre = (especie: Especie): boolean =>
  (ESPECIES_CON_NOMBRE as readonly Especie[]).includes(especie);

export const puedeFaltarElArete = ({ origen, especie, nombre }: DatosParaExigirArete): boolean =>
  nacioEnLaFinca(origen) || (seLlamaPorNombre(especie) && nombre !== null);

/** El arete se escribe en mayúsculas; quien lo capture en minúsculas no debería tropezar. */
export const normalizarArete = (arete: string | null): string | null => arete?.trim().toUpperCase() || null;

function areteValido(entrada: string | null, datos: DatosParaExigirArete): string | null {
  const arete = normalizarArete(entrada);
  if (arete === null && !puedeFaltarElArete(datos))
    throw new AreteObligatorio(
      seLlamaPorNombre(datos.especie)
        ? 'Escriba el arete o el nombre del animal.'
        : 'El arete es obligatorio. Si el animal todavía no tiene, escriba un número provisional, como SA-001.',
    );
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
 * Devuelve la identificación normalizada; `datos` dice si al animal le puede faltar el arete.
 * @throws AreteObligatorio si falta el arete y no puede faltar.
 * @throws AreteInvalido o DiioInvalido si no tienen la forma correcta.
 */
export function identificacionValida(
  identificacion: IdentificacionDelAnimal,
  datos: DatosParaExigirArete,
): IdentificacionDelAnimal {
  return { arete: areteValido(identificacion.arete, datos), diio: diioValido(identificacion.diio) };
}
