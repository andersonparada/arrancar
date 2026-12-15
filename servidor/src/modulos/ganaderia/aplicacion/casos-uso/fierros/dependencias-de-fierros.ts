import type { DocumentosProtegidos } from '../../../../core/compartido/aplicacion/documentos-protegidos.js';
import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Fierro } from '../../../dominio/fierro.js';
import type { ConsultasFierros } from '../../puertos/consultas-fierros.js';
import type { RepositorioFierros } from '../../puertos/repositorio-fierros.js';

/** Lo que usan los casos de uso de los fierros. */
export interface DependenciasDeFierros {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioFierros;
  consultas: ConsultasFierros;
  auditoria: Auditoria;
  reloj: Reloj;
  /** Para guardar y borrar la imagen y el documento del fierro (siempre del recurso `ganaderia.fierros`). */
  documentos: DocumentosProtegidos;
}

/** Dueño de los archivos del fierro y recurso de su auditoría. */
export const RECURSO_DE_FIERROS = 'ganaderia.fierros';

/**
 * Con `bloqueando`, la fila queda bloqueada hasta el final de la transacción.
 * @throws RecursoNoEncontrado si no existe o no es de la empresa.
 */
export async function fierroExistente(
  repositorio: RepositorioFierros,
  id: string,
  bloqueando = false,
): Promise<Fierro> {
  const identificador = Identificador.desde<'Fierro'>(id);
  const fierro = await (bloqueando ? repositorio.buscarBloqueando(identificador) : repositorio.buscar(identificador));
  if (!fierro) throw new RecursoNoEncontrado('El fierro');
  return fierro;
}
