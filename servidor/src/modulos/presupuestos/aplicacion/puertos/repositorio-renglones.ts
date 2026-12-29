import type { LineaDeCambio, RenglonVigente } from '../../dominio/cambios.js';
import type { Renglon } from '../../dominio/renglon.js';

export type RenglonConVigente = RenglonVigente & { renglon: Renglon; rubroActivo: boolean };

export interface RepositorioRenglones {
  dePresupuesto(presupuestoId: string): Promise<RenglonConVigente[]>;
  /** Uno solo, o `null` si no es de ese presupuesto. */
  buscar(presupuestoId: string, renglonId: string): Promise<RenglonConVigente | null>;
  contar(presupuestoId: string): Promise<number>;
  agregar(renglones: readonly Renglon[]): Promise<void>;
  guardar(renglon: Renglon): Promise<void>;
  eliminar(renglon: Renglon): Promise<void>;
  /** El historial de cambios solo se agrega. */
  agregarCambios(lineas: readonly LineaDeCambio[], motivo: string | null): Promise<void>;
}
