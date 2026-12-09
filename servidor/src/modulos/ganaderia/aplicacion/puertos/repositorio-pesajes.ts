import type { Pesaje, PesajeId } from '../../dominio/pesaje.js';
import type { PesajeDeLote, PesajeDeLoteId } from '../../dominio/pesaje-de-lote.js';

/** Un pesaje guardado con quién lo registró (para reconocer el reintento de la misma persona). */
export interface PesajeGuardado {
  pesaje: Pesaje;
  registradoPor: string | null;
}

/** Guarda y recupera los pesajes para modificarlos. La seguridad por empresa y por finca del animal (RLS) limita lo que se ve. */
export interface RepositorioPesajes {
  buscar(id: PesajeId): Promise<Pesaje | null>;
  /** El pesaje que ya creó esa clave de captura, entre los que el operador ve. */
  buscarPorClave(claveDeCaptura: string): Promise<PesajeGuardado | null>;
  /** Guarda el pesaje; devuelve falso si no se guardó por chocar con otro (la misma clave o el mismo animal y día). */
  agregar(pesaje: Pesaje): Promise<boolean>;
  guardar(pesaje: Pesaje): Promise<void>;
  eliminar(pesaje: Pesaje): Promise<void>;
  /** Cuántos pesajes tiene el animal y cuántos de ellos no son del día de su alta (el peso al alta no es historia). */
  contarDelAnimal(animalId: string, fechaDeAlta: string): Promise<{ total: number; fueraDelAlta: number }>;
  /** Pasa el pesaje del día del alta a la nueva fecha de alta; devuelve su peso, o null si no había. */
  moverPesoDelAlta(animalId: string, cambio: { desde: string; hasta: string }): Promise<string | null>;
}

/** Guarda y recupera los pesajes de lote. */
export interface RepositorioPesajesDeLote {
  buscar(id: PesajeDeLoteId): Promise<PesajeDeLote | null>;
  /** Devuelve falso si el lote ya tiene un pesaje ese día. */
  agregar(pesaje: PesajeDeLote): Promise<boolean>;
  guardar(pesaje: PesajeDeLote): Promise<void>;
  eliminar(pesaje: PesajeDeLote): Promise<void>;
}
