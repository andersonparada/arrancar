import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Cultivo } from '../../../dominio/cultivo.js';
import type { ConsultasCultivos } from '../../puertos/consultas-cultivos.js';
import type { RepositorioCultivos } from '../../puertos/repositorio-cultivos.js';

/** Lo que usan los casos de uso de los cultivos. */
export interface DependenciasDeCultivos {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioCultivos;
  consultas: ConsultasCultivos;
  auditoria: Auditoria;
}

/** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
export async function cultivoExistente(repositorio: RepositorioCultivos, id: string): Promise<Cultivo> {
  const cultivo = await repositorio.buscar(Identificador.desde(id));
  if (!cultivo) throw new RecursoNoEncontrado('El cultivo');
  return cultivo;
}
