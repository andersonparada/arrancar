import type { Conteo } from '../../../dominio/conteo.js';
import type { FaltanteDelConteoDto } from '../../dto/conteo.dto.js';
import type { DependenciasDeConteos } from './dependencias-de-conteos.js';

/**
 * Los animales que el hato tenía en la finca el día del conteo y no se vieron. Solo hay faltantes si el conteo fue por
 * arete (se vio al menos un animal): sin eso, el conteo solo sabe cuántas cabezas, no cuáles.
 */
export async function faltantesDelConteo(
  { repositorio, hato }: Pick<DependenciasDeConteos, 'repositorio' | 'hato'>,
  conteo: Conteo,
): Promise<FaltanteDelConteoDto[]> {
  const vistos = new Set(await repositorio.animalesContados(conteo.id));
  if (vistos.size === 0) return [];
  const { localidadId, fecha } = conteo.instantanea();
  return (await hato.animalesDeLaFinca(localidadId, fecha)).filter((animal) => !vistos.has(animal.animalId));
}
