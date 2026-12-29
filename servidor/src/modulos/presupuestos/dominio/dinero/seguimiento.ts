export const ACCIONES_DE_SEGUIMIENTO = ['ya_se_hizo', 'mover', 'quitar'] as const;
export type AccionDeSeguimiento = (typeof ACCIONES_DE_SEGUIMIENTO)[number];

export interface Seguimiento {
  renglonId: string;
  accion: AccionDeSeguimiento;
  centavos: number;
  /** Solo al mover. */
  mesNuevo: string | null;
}
