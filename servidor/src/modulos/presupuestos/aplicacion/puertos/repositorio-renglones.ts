import type { LineaDeCambio, RenglonVigente } from '../../dominio/cambios.js';
import type { Renglon } from '../../dominio/renglon.js';

export type RenglonConVigente = RenglonVigente & { renglon: Renglon; rubroActivo: boolean };

/** Lo que acompaña a las líneas de un cambio; la clave y su huella van juntas. */
export interface DatosDelCambio {
  motivo: string | null;
  idempotencia: { clave: string; huella: string } | null;
}

export interface RepositorioRenglones {
  dePresupuesto(presupuestoId: string): Promise<RenglonConVigente[]>;
  /** Uno solo, o `null` si no es de ese presupuesto. */
  buscar(presupuestoId: string, renglonId: string): Promise<RenglonConVigente | null>;
  contar(presupuestoId: string): Promise<number>;
  /** Con `idempotencia`, todos quedan marcados con la clave del envío. */
  agregar(renglones: readonly Renglon[], idempotencia?: { clave: string; huella: string } | null): Promise<void>;
  /** La huella de lo que ya se agregó con esa clave, o `null` si nunca llegó. */
  huellaDeEnvio(clave: string): Promise<string | null>;
  guardar(renglon: Renglon): Promise<void>;
  eliminar(renglon: Renglon): Promise<void>;
  /** El historial de cambios solo se agrega. */
  agregarCambios(lineas: readonly LineaDeCambio[], datos: DatosDelCambio): Promise<void>;
  /** La huella de lo que ya se envió con esa clave, o `null` si nunca llegó. */
  huellaDeClave(clave: string): Promise<string | null>;
}
