import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Animal } from '../../../dominio/animal.js';
import { especieDeLaCria } from '../../../dominio/cruces.js';
import type { Especie } from '../../../dominio/especies.js';
import { exigirEspecieUsable } from '../../../dominio/habilitacion-de-especies.js';
import type { DependenciasDelHato } from './dependencias-de-reproduccion.js';

interface PartoDeLaMadre {
  madre: Animal;
  /** El servicio ligado al parto, ya revisado que es de la madre. */
  servicioId: string | null;
  /** Si el parto deja alguna cría viva: un aborto o un nacido muerto no crea animales. */
  hayCrias: boolean;
}

/**
 * De qué especie nacen las crías: la de la madre, o mular si es de yegua con burro o de burra con caballo. Con el padre
 * escrito a mano o sin servicio sale la de la madre. No revisa de nuevo la pareja (lo hizo el servicio) ni exige ver al
 * padre, que puede estar ya en otra finca. La mula exige que la empresa maneje mulas, solo si nace alguna.
 * @throws EspecieNoHabilitada si nace una mula y la empresa no las maneja.
 */
export async function especieDeLasCrias(
  { servicios, configuracion }: Pick<DependenciasDelHato, 'servicios' | 'configuracion'>,
  operador: Operador,
  { madre, servicioId, hayCrias }: PartoDeLaMadre,
): Promise<Especie> {
  const { especie } = madre.instantanea();
  if (servicioId === null || !hayCrias) return especie;
  const cria = especieDeLaCria(especie, await servicios.especieDelToro(Identificador.desde(servicioId)));
  if (cria !== especie) exigirEspecieUsable(cria, await configuracion.especiesHabilitadas(operador));
  return cria;
}
