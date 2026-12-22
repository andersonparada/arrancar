import type { Animal } from './animales.api';

/** Animal del hato con su último peso y su ganancia diaria en kg (nulos si no hay pesajes con qué compararlo). */
export interface AnimalEnLista extends Animal {
  /** Falso sin `ganaderia.pesajes.ver`: los datos de peso van nulos y no significan «sin pesar». */
  verPesos: boolean;
  ultimoPesoKg: string | null;
  fechaDelUltimoPeso: string | null;
  gananciaDiariaKg: number | null;
}
