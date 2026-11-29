import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { AutorizacionDelLibro } from '../../../dominio/autorizacion-del-libro.js';
import type { ConsultasAutorizacionesDelLibro } from '../../puertos/consultas-autorizaciones-del-libro.js';
import type { RepositorioAutorizacionesDelLibro } from '../../puertos/repositorio-autorizaciones-del-libro.js';

/** Lo que usan los casos de uso de las autorizaciones del libro. */
export interface DependenciasDeAutorizacionesDelLibro {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioAutorizacionesDelLibro;
  consultas: ConsultasAutorizacionesDelLibro;
  auditoria: Auditoria;
}

/** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
export async function autorizacionDelLibroExistente(
  repositorio: RepositorioAutorizacionesDelLibro,
  id: string,
): Promise<AutorizacionDelLibro> {
  const autorizacionDelLibro = await repositorio.buscar(Identificador.desde(id));
  if (!autorizacionDelLibro) throw new RecursoNoEncontrado('La autorización del libro');
  return autorizacionDelLibro;
}
