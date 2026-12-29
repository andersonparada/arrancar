import type { Presupuesto, PresupuestoId } from '../../dominio/presupuesto.js';

/** Guarda y recupera los presupuestos para modificarlos. La seguridad por empresa (RLS) limita lo que se ve. */
export interface RepositorioPresupuestos {
  /** Con candado hasta que termine la transacción: dos cambios a la vez no se pisan. */
  bloquear(id: PresupuestoId): Promise<Presupuesto | null>;
  /** Sin candado, para quien solo lee: una exportación no espera a una importación en curso. */
  buscarPresupuesto(id: PresupuestoId): Promise<Presupuesto | null>;
  agregar(presupuesto: Presupuesto): Promise<void>;
  guardar(presupuesto: Presupuesto): Promise<void>;
  /** Con sus renglones; solo un borrador. */
  eliminar(presupuesto: Presupuesto): Promise<void>;
  /** El nombre de otro presupuesto principal que cubra alguno de sus meses, o `null`. */
  otroPrincipalEnSusMeses(presupuesto: Presupuesto): Promise<string | null>;
  /** Si la empresa ya aprobó alguno: desde entonces, cambiar lo que se compara pide motivo. */
  hayAprobados(): Promise<boolean>;
}
