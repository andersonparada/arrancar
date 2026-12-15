import type { Conteo } from '../../../dominio/conteo.js';
import type { LineaDeConteo } from '../../../dominio/diferencias-de-conteo.js';
import type { FaltanteDelConteoDto } from '../../dto/conteo.dto.js';
import type { DependenciasDeConteos } from './dependencias-de-conteos.js';

/**
 * Los animales que el hato tenía en la finca el día del conteo y no se vieron. Solo hay faltantes si el conteo fue por
 * arete (se vio al menos un animal): sin eso, el conteo solo sabe cuántas cabezas, no cuáles. En un conteo por potrero, el
 * alcance son solo los potreros contados: los animales de los demás potreros de la finca no son faltantes.
 */
export async function faltantesDelConteo(
  { repositorio, hato }: Pick<DependenciasDeConteos, 'repositorio' | 'hato'>,
  conteo: Conteo,
): Promise<FaltanteDelConteoDto[]> {
  const vistos = new Set(await repositorio.animalesContados(conteo.id));
  if (vistos.size === 0) return [];
  const { localidadId, fecha } = conteo.instantanea();
  const potreros = potrerosContados(await repositorio.lineas(conteo.id));
  return (await hato.animalesDeLaFinca(localidadId, fecha)).filter(
    (animal) => !vistos.has(animal.animalId) && (!potreros || potreros.has(animal.parcelaId)),
  );
}

/** Los potreros que se contaron, o `null` si el conteo fue de toda la finca (una línea sin potrero, o ninguna). */
function potrerosContados(lineas: readonly LineaDeConteo[]): Set<string | null> | null {
  if (lineas.length === 0 || lineas.some((linea) => linea.parcelaId === null)) return null;
  return new Set(lineas.map((linea) => linea.parcelaId));
}
