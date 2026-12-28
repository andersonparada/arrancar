/** Grupo de pago tal como lo ve el usuario en pantalla. */
export interface GrupoDePagoDto {
  id: string;
  codigo: string;
  nombre: string;
  periodicidad: 'mensual' | 'quincenal' | 'catorcenal' | 'semanal';
  /** En semanales y catorcenales, el primer día de un período; en los demás, la de su día de descanso. */
  fechaAncla: string;
  /** El último día de la semana de trabajo (0 es domingo). */
  diaDeDescanso: number;
  localidadId: string | null;
  activo: boolean;
}

/** Lo que se recibe para registrar o cambiar un grupo de pago, ya validado en su forma. */
export type SolicitudDeGrupoDePago = Omit<GrupoDePagoDto, 'id' | 'fechaAncla' | 'diaDeDescanso'> & {
  /** Semanal y catorcenal. */
  fechaAncla?: string | null | undefined;
  /** Quincenal y mensual; sin él, domingo al crear y el mismo de antes al cambiar. */
  diaDeDescanso?: number | undefined;
};
