import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Animal } from '../../../dominio/animal.js';
import { especieDeLaCria, exigirPadreDeLaMadre } from '../../../dominio/cruces.js';
import type { Especie } from '../../../dominio/especies.js';
import { exigirEspecieUsable } from '../../../dominio/habilitacion-de-especies.js';
import type { DependenciasDelHato } from './dependencias-de-reproduccion.js';

/**
 * De qué especie nacen las crías: la de la madre, o mular si es de yegua con burro o de burra con caballo. Con el padre
 * escrito a mano sale la de la madre. La mula exige que la empresa maneje mulas.
 * @throws RecursoNoEncontrado si el padre del servicio no existe o el operador no lo ve.
 * @throws EspecieNoHabilitada si nace una mula y la empresa no las maneja.
 */
export async function especieDeLasCrias(
  { hato, configuracion }: Pick<DependenciasDelHato, 'hato' | 'configuracion'>,
  operador: Operador,
  { madre, padreId }: { madre: Animal; padreId: string | null },
): Promise<Especie> {
  const { especie } = madre.instantanea();
  if (padreId === null) return especie;
  const padre = await hato.repositorio.buscar(Identificador.desde(padreId));
  if (!padre) throw new RecursoNoEncontrado('El padre');
  exigirPadreDeLaMadre(especie, padre.instantanea().especie);
  const cria = especieDeLaCria(especie, padre.instantanea().especie);
  if (cria !== especie) exigirEspecieUsable(cria, await configuracion.especiesHabilitadas(operador));
  return cria;
}
