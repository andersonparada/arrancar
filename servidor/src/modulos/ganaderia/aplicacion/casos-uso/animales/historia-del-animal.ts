import type { Animal } from '../../../dominio/animal.js';
import type { DependenciasDeAnimales } from './dependencias-de-animales.js';

/**
 * Si el animal tiene historia más allá de su alta: cambios de identificación, de categoría, de ubicación, de propiedad o
 * de lote, eventos de reproducción, crías o más pesajes que el del día de su alta. Un animal con historia se da de baja:
 * no se elimina (ni se quita al anular el parto que lo creó). Con `{ conPesajes: false }` los pesajes no cuentan: al
 * anular una compra se van con el animal y la anulación los audita uno por uno.
 */
export async function animalConHistoria(
  { historiales, repositorio, pesajes }: Pick<DependenciasDeAnimales, 'historiales' | 'repositorio' | 'pesajes'>,
  animal: Animal,
  { conPesajes = true }: { conPesajes?: boolean } = {},
): Promise<boolean> {
  const { id, fechaDeAlta } = animal.instantanea();
  return (
    (await historiales.tieneHistoriaPosteriorAlAlta(id.valor)) ||
    (await repositorio.tieneDescendientes(id)) ||
    (conPesajes && (await pesajes.contarDelAnimal(id.valor, fechaDeAlta)).fueraDelAlta > 0)
  );
}
