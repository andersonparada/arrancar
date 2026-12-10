import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import { Animal } from '../../dominio/animal.js';
import type { EnlacesDelAnimal } from '../../aplicacion/puertos/repositorio-animales.js';
import type { animales } from './animales.tablas.js';

type Fila = typeof animales.$inferSelect;

/** Traduce entre la fila de la tabla y la entidad; lo que ve la pantalla lo arman las consultas. */
export const mapeadorDeAnimal = {
  aEntidad(fila: Fila): Animal {
    const { id, empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...campos } = fila;
    const { loteId, partoId, compraId, bajaId, ...propiedades } = campos;
    return Animal.reconstruir({
      ...propiedades,
      id: Identificador.desde(id),
      empresaId: Identificador.desde(empresaId),
    });
  },

  /** `enlaces` son las llaves que el alta escribe una sola vez (la cría nacida de un parto lleva su `parto_id`). */
  aFila(animal: Animal, enlaces: EnlacesDelAnimal = {}): typeof animales.$inferInsert {
    const { id, empresaId, ...datos } = animal.instantanea();
    return { ...datos, ...enlaces, id: id.valor, empresaId: empresaId.valor };
  },
};
