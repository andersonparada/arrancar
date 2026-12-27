import type { Especie } from '../../dominio/especies.js';
import type { Raza, RazaId } from '../../dominio/raza.js';

/** Guarda y recupera las razas para modificarlos. La seguridad por empresa (RLS) limita lo que se ve. */
export interface RepositorioRazas {
  buscar(id: RazaId): Promise<Raza | null>;
  agregar(raza: Raza): Promise<void>;
  eliminar(raza: Raza): Promise<void>;
  guardar(raza: Raza): Promise<void>;
  /** Las especies de las que la empresa ya tiene alguna raza (activa o no). */
  especiesConRazas(): Promise<Especie[]>;
  /** Agrega las razas sugeridas; las que ya existan (mismo nombre y especie) no se tocan. */
  sembrar(razas: readonly Raza[]): Promise<void>;
}
