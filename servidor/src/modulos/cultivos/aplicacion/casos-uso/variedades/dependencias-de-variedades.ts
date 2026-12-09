import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Variedad } from '../../../dominio/variedad.js';
import type { ConsultasVariedades } from '../../puertos/consultas-variedades.js';
import type { RepositorioVariedades } from '../../puertos/repositorio-variedades.js';

/** Lo que usan los casos de uso de las variedades. */
export interface DependenciasDeVariedades {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioVariedades;
  consultas: ConsultasVariedades;
  auditoria: Auditoria;
}

/** @throws RecursoNoEncontrado si no existe, no es de la empresa o no es de ese cultivo. */
export async function variedadExistente(
  repositorio: RepositorioVariedades,
  { cultivoId, variedadId }: { cultivoId: string; variedadId: string },
): Promise<Variedad> {
  const variedad = await repositorio.buscar(Identificador.desde(variedadId));
  if (!variedad || variedad.instantanea().cultivoId.valor !== cultivoId) throw new RecursoNoEncontrado('La variedad');
  return variedad;
}
