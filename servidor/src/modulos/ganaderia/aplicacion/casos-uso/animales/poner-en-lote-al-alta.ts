import type { Animal } from '../../../dominio/animal.js';
import { exigirQuePuedanEntrar, type AnimalParaLote } from '../../../dominio/pertenencia-a-lote.js';
import { loteExistente } from '../lotes/dependencias-de-lotes.js';
import type { DependenciasDeAnimales } from './dependencias-de-animales.js';

/**
 * Mete al animal recién dado de alta en el lote elegido, desde su fecha de alta: el lote debe verse, estar abierto y
 * ser de la especie y de la finca del animal, y no empezar después del alta. Escribe la pertenencia y la copia vigente
 * en `animales.lote_id`. Corre dentro de la unidad de trabajo del alta.
 * @throws RecursoNoEncontrado si el lote no existe o es de una finca que el operador no ve.
 * @throws LoteCerrado, EspecieDistintaDelLote, AnimalDeOtraFincaQueElLote o FechaAnteriorALaVigente si no cumple.
 */
export async function ponerEnLoteAlDarDeAlta(
  { lotes, pertenencias }: Pick<DependenciasDeAnimales, 'lotes' | 'pertenencias'>,
  { animal, loteId }: { animal: Animal; loteId: string },
): Promise<void> {
  const lote = await loteExistente(lotes, loteId);
  const { id, arete, especie, localidadId, fechaDeAlta } = animal.instantanea();
  const paraElLote: AnimalParaLote = {
    id: id.valor,
    arete,
    especie,
    estado: 'en_hato',
    localidadId,
    loteId: null,
    desdeEnLote: null,
    desdeEnUbicacion: fechaDeAlta,
    fechaDeAlta,
  };
  exigirQuePuedanEntrar(lote, [paraElLote], fechaDeAlta);
  await pertenencias.agregar([id.valor], { loteId, fecha: fechaDeAlta });
}
