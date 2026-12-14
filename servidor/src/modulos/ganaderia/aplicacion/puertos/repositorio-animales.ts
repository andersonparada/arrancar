import type { Animal, AnimalId } from '../../dominio/animal.js';

/** Las llaves que solo escribe el alta: la cría nacida de un parto lleva su `parto_id` y el comprado su `compra_id`. */
export interface EnlacesDelAnimal {
  partoId?: string;
  compraId?: string;
}

/** Guarda y recupera los animales para modificarlos. La seguridad por empresa y por finca (RLS) limita lo que se ve. */
export interface RepositorioAnimales {
  buscar(id: AnimalId): Promise<Animal | null>;
  /** El animal en el hato con ese arete, entre los que el operador ve. */
  buscarEnHatoPorArete(arete: string): Promise<Animal | null>;
  agregar(animal: Animal, enlaces?: EnlacesDelAnimal): Promise<void>;
  guardar(animal: Animal): Promise<void>;
  eliminar(animal: Animal): Promise<void>;
  /** Si algún animal lo tiene como madre o como padre. */
  tieneDescendientes(id: AnimalId): Promise<boolean>;
  /** La compra que lo dio de alta, o `null` si no vino de una. */
  compraDe(id: AnimalId): Promise<string | null>;
}
