import { FierroDelAnimalInvalido } from './errores-de-animales.js';

/** El fierro que lleva un animal: uno del catálogo de la empresa o uno ajeno escrito a mano. */
export interface DatosDeFierroDelAnimal {
  fierroId: string | null;
  fierroAjeno: string | null;
}

const LARGO_MAXIMO_DEL_AJENO = 80;

function exigirUnoSolo(fierroId: string | null, ajeno: string | null, obligatorio: boolean): void {
  if (fierroId !== null && ajeno !== null)
    throw new FierroDelAnimalInvalido('Elija un fierro de la empresa o escriba uno ajeno, no los dos.');
  if (obligatorio && fierroId === null && ajeno === null)
    throw new FierroDelAnimalInvalido('Elija un fierro de la empresa o escriba el ajeno.');
}

/** @throws FierroDelAnimalInvalido si van los dos o ninguno (con `obligatorio`), o si el ajeno pasa de 80 caracteres. */
export function fierroDelAnimalValido(datos: DatosDeFierroDelAnimal, obligatorio: boolean): DatosDeFierroDelAnimal {
  const ajeno = datos.fierroAjeno?.trim() || null;
  exigirUnoSolo(datos.fierroId, ajeno, obligatorio);
  if ((ajeno?.length ?? 0) > LARGO_MAXIMO_DEL_AJENO)
    throw new FierroDelAnimalInvalido(`El fierro ajeno lleva hasta ${LARGO_MAXIMO_DEL_AJENO} letras.`);
  return { fierroId: datos.fierroId, fierroAjeno: ajeno };
}
