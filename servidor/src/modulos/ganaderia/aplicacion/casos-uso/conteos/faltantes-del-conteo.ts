import type { Conteo } from '../../../dominio/conteo.js';
import type { FaltanteDelConteoDto } from '../../dto/conteo.dto.js';
import type { DependenciasDeConteos } from './dependencias-de-conteos.js';

/**
 * Los animales que el hato tenía en la finca el día del conteo y no se vieron. Solo hay faltantes si el conteo fue por
 * arete (se vio al menos un animal): sin eso, el conteo solo sabe cuántas cabezas, no cuáles. En un conteo por potrero, el
 * alcance son los cortes de sus líneas: los potreros contados y «Sin potrero». Al cerrar, «Sin potrero» entra como línea
 * si había ganado sin potrero; así un conteo cerrado antes de ese corte sigue dando lo mismo que su foto.
 */
export async function faltantesDelConteo(
  { repositorio, hato }: Pick<DependenciasDeConteos, 'repositorio' | 'hato'>,
  conteo: Conteo,
): Promise<FaltanteDelConteoDto[]> {
  const vistos = new Set(await repositorio.animalesContados(conteo.id));
  if (vistos.size === 0) return [];
  const { localidadId, fecha, alcance } = conteo.instantanea();
  const potreros =
    alcance === 'potrero' ? new Set((await repositorio.lineas(conteo.id)).map((linea) => linea.parcelaId)) : null;
  return (await hato.animalesDeLaFinca(localidadId, fecha)).filter(
    (animal) => !vistos.has(animal.animalId) && (!potreros || potreros.has(animal.parcelaId)),
  );
}
