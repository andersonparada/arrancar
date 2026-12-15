import type { Conteo, ConteoId } from '../../dominio/conteo.js';
import type { LineaDeConteo } from '../../dominio/diferencias-de-conteo.js';

/**
 * Guarda y recupera los conteos con sus líneas y los animales vistos. La seguridad por empresa y por finca (RLS) limita
 * lo que se ve; quien llama revisa que el conteo esté abierto antes de reemplazar lo contado.
 */
export interface RepositorioConteos {
  buscar(id: ConteoId): Promise<Conteo | null>;
  /** Igual que `buscar`, pero bloquea la fila hasta el final de la transacción: quien cambia el conteo espera su turno. */
  buscarParaActualizar(id: ConteoId): Promise<Conteo | null>;
  agregar(conteo: Conteo): Promise<void>;
  /** Guarda lo único que cambia de un conteo ya abierto: su cierre o su anulación. */
  guardarEstado(conteo: Conteo): Promise<void>;
  lineas(conteoId: ConteoId): Promise<LineaDeConteo[]>;
  /** Reemplaza todas las líneas del conteo por estas (al cerrar, con la foto del sistema ya puesta). */
  reemplazarLineas(conteo: Conteo, lineas: readonly LineaDeConteo[]): Promise<void>;
  animalesContados(conteoId: ConteoId): Promise<string[]>;
  /** Anota un animal visto; si ya estaba anotado no hace nada. */
  agregarAnimalContado(conteo: Conteo, animalId: string): Promise<void>;
  /** Quita un animal de los vistos; si no estaba no hace nada. */
  quitarAnimalContado(conteo: Conteo, animalId: string): Promise<void>;
  /** Reemplaza todos los animales vistos del conteo por estos. */
  reemplazarAnimalesContados(conteo: Conteo, animalIds: readonly string[]): Promise<void>;
}
