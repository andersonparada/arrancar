import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { DependenciasDeLabores } from '../labores/dependencias-de-labores.js';

/**
 * El precio de una finca solo lo pone o lo anula quien la tiene asignada; la tabla no lleva alcance por localidad a
 * propósito (§5.4), así que se cuida aquí. El general (sin finca) no se restringe.
 * @throws RecursoNoEncontrado nombrando lo que se pidió, para no revelar que existe.
 */
export async function exigirLocalidadVisible(
  { localidades }: Pick<DependenciasDeLabores, 'localidades'>,
  localidadId: string | null,
  recurso: string,
): Promise<void> {
  if (localidadId === null) return;
  const visibles = await localidades.visibles();
  if (!visibles.some((localidad) => localidad.id === localidadId)) throw new RecursoNoEncontrado(recurso);
}
