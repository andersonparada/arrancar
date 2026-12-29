export const ACCIONES_DE_SEGUIMIENTO = ['ya_se_hizo', 'mover', 'quitar'] as const;
export type AccionDeSeguimiento = (typeof ACCIONES_DE_SEGUIMIENTO)[number];

export interface Seguimiento {
  id: string;
  /** Cuándo se anotó (ISO en UTC). */
  registradoEn: string;
  renglonId: string;
  accion: AccionDeSeguimiento;
  centavos: number;
  /** El mes del renglón del que sale lo marcado. */
  mesOrigen: string;
  /** Solo al mover. */
  mesNuevo: string | null;
}
