import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { TipoDeLabor } from '../../../dominio/tipo-de-labor.js';
import type { ConsultasTiposDeLabor } from '../../puertos/consultas-tipos-de-labor.js';
import type { RepositorioTiposDeLabor } from '../../puertos/repositorio-tipos-de-labor.js';

/** Lo que usan los casos de uso de los tipos de labor. */
export interface DependenciasDeTiposDeLabor {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioTiposDeLabor;
  consultas: ConsultasTiposDeLabor;
  auditoria: Auditoria;
}

/** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
export async function tipoDeLaborExistente(repositorio: RepositorioTiposDeLabor, id: string): Promise<TipoDeLabor> {
  const tipoDeLabor = await repositorio.buscar(Identificador.desde(id));
  if (!tipoDeLabor) throw new RecursoNoEncontrado('El tipo de labor');
  return tipoDeLabor;
}
