import type { MedioDePago, MedioDePagoId } from '../../dominio/medio-de-pago.js';

/** Guarda y recupera los medios de pago para modificarlos. La seguridad por empresa (RLS) limita lo que se ve. */
export interface RepositorioMediosDePago {
  buscar(id: MedioDePagoId): Promise<MedioDePago | null>;
  agregar(medioDePago: MedioDePago): Promise<void>;
  guardar(medioDePago: MedioDePago): Promise<void>;
  eliminar(medioDePago: MedioDePago): Promise<void>;
  /** Si la empresa ya tiene sus medios de sistema. */
  haySembrados(): Promise<boolean>;
  /** Agrega los medios de sistema; el que choque por nombre o clave se deja como está. */
  sembrar(medios: readonly MedioDePago[]): Promise<void>;
}
