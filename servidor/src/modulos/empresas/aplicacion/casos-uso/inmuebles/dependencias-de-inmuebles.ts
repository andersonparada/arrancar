import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { DocumentosProtegidos } from '../../../../core/compartido/aplicacion/documentos-protegidos.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Inmueble } from '../../../dominio/inmueble.js';
import type { ConsultasInmuebles } from '../../puertos/consultas-inmuebles.js';
import type { InmuebleDto } from '../../dto/inmueble.dto.js';
import type { ValorDeInmuebleDto } from '../../dto/valor-de-inmueble.dto.js';
import type { ConsultasValoresDeInmueble } from '../../puertos/valores-de-inmueble.js';
import type { RepositorioInmuebles } from '../../puertos/repositorio-inmuebles.js';

/** El recurso de la auditoría de los inmuebles y el `recurso_dueno` de su escritura y del documento de sus valores. */
export const RECURSO_DE_INMUEBLES = 'empresas.inmuebles';

/** Lo que usan los casos de uso de los inmuebles. */
export interface DependenciasDeInmuebles {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioInmuebles;
  consultas: ConsultasInmuebles;
  /** Para dejar en la auditoría los valores con que estaba el inmueble. */
  valores: ConsultasValoresDeInmueble;
  auditoria: Auditoria;
  /** Para borrar la escritura y los documentos de los valores cuando se elimina el inmueble. */
  documentos: DocumentosProtegidos;
}

/** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
export async function inmuebleExistente(repositorio: RepositorioInmuebles, id: string): Promise<Inmueble> {
  const inmueble = await repositorio.buscar(Identificador.desde(id));
  if (!inmueble) throw new RecursoNoEncontrado('El inmueble');
  return inmueble;
}

/**
 * Como `inmuebleExistente`, pero con la fila bloqueada hasta el fin de la transacción: para los casos de uso que
 * reescriben o eliminan el inmueble sin pisar la escritura que otra subida acaba de poner.
 * @throws RecursoNoEncontrado si no existe o no es de la empresa.
 */
export async function inmuebleExistenteBloqueando(repositorio: RepositorioInmuebles, id: string): Promise<Inmueble> {
  const inmueble = await repositorio.buscarBloqueando(Identificador.desde(id));
  if (!inmueble) throw new RecursoNoEncontrado('El inmueble');
  return inmueble;
}

/** El inmueble como estaba, con sus valores (las dos series): lo que queda en la auditoría al eliminarlo o cambiar su estado. */
export async function inmuebleParaAuditar(
  dependencias: Pick<DependenciasDeInmuebles, 'consultas' | 'valores'>,
  inmuebleId: string,
): Promise<InmuebleDto & { valores: ValorDeInmuebleDto[] }> {
  const inmueble = await dependencias.consultas.obtener(inmuebleId);
  return { ...inmueble, valores: await dependencias.valores.listar(inmuebleId) };
}

/** Borra los archivos de un inmueble que ya se eliminó (los valores se fueron con él): la escritura y los documentos de sus valores. */
export async function borrarArchivosDelInmueble(
  documentos: DocumentosProtegidos,
  inmueble: { escrituraArchivoId: string | null; valores: { archivoId: string | null }[] },
): Promise<void> {
  const archivos = [inmueble.escrituraArchivoId, ...inmueble.valores.map((valor) => valor.archivoId)];
  for (const archivoId of archivos) if (archivoId) await documentos.eliminar(archivoId, RECURSO_DE_INMUEBLES);
}
