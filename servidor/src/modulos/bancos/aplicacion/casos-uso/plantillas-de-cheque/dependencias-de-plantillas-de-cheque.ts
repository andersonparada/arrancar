import { AccesoDenegado, RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { ClaveDePlantilla } from '../../../dominio/formatos-de-cheque/clave-de-plantilla.js';
import type { VersionDePlantilla } from '../../../dominio/formatos-de-cheque/version-de-plantilla.js';
import type { RepositorioDePlantillasDeCheque } from '../../puertos/repositorio-de-plantillas-de-cheque.js';

/** Lo que usan los casos de uso de las bases de cheque de la instalación. */
export interface DependenciasDePlantillasDeCheque {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioDePlantillasDeCheque;
}

/**
 * Segunda defensa: la ruta ya exige superacceso y la base lo vuelve a comprobar al escribir.
 * @throws AccesoDenegado si quien llama no es de soporte.
 */
export function exigirSoporte(operador: Operador): void {
  if (!operador.esSuperacceso) throw new AccesoDenegado();
}

/** @throws RecursoNoEncontrado si no hay una base con esa clave. */
export async function ultimaVersionExistente(
  repositorio: RepositorioDePlantillasDeCheque,
  clave: ClaveDePlantilla,
): Promise<VersionDePlantilla> {
  const ultima = await repositorio.ultimaVersion(clave);
  if (!ultima) throw new RecursoNoEncontrado('La plantilla de cheque');
  return ultima;
}
