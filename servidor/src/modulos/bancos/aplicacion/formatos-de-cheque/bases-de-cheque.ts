import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import type { VersionDePlantilla } from '../../dominio/formatos-de-cheque/version-de-plantilla.js';
import type { RepositorioDePlantillasDeCheque } from '../puertos/repositorio-de-plantillas-de-cheque.js';
import { PlantillaNoDisponible } from './errores-de-adopcion.js';

/**
 * La versión que se fija al elegir una base para algo nuevo: la última, que debe estar activa (el servidor la fija, nunca
 * el cuerpo: S-5).
 * @throws RecursoNoEncontrado si la base no existe; PlantillaNoDisponible si soporte la retiró.
 */
export async function ultimaVersionActiva(
  plantillas: RepositorioDePlantillasDeCheque,
  clave: string,
): Promise<VersionDePlantilla> {
  const ultima = await plantillas.ultimaVersion(clave);
  if (!ultima) throw new RecursoNoEncontrado('La plantilla de cheque');
  if (!ultima.activa) throw new PlantillaNoDisponible();
  return ultima;
}

/** @throws RecursoNoEncontrado si esa versión de la base no existe. */
export async function versionDeLaBase(
  plantillas: RepositorioDePlantillasDeCheque,
  { clave, numero }: { clave: string; numero: number },
): Promise<VersionDePlantilla> {
  const version = await plantillas.version(clave, numero);
  if (!version) throw new RecursoNoEncontrado('La plantilla de cheque');
  return version;
}
