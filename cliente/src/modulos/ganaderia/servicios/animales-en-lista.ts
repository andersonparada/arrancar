import type { Animal } from './animales.api';

/** Animal del hato con su último peso y su ganancia diaria en kg (nulos si no hay pesajes con qué compararlo). */
export interface AnimalEnLista extends Animal {
  ultimoPesoKg: string | null;
  fechaDelUltimoPeso: string | null;
  gananciaDiariaKg: number | null;
}
