/** Grupo de pago tal como lo ve el usuario en pantalla. */
export interface GrupoDePagoDto {
  id: string;
  codigo: string;
  nombre: string;
  periodicidad: 'mensual' | 'quincenal' | 'catorcenal' | 'semanal';
  fechaAncla: string;
  localidadId: string | null;
  activo: boolean;
}

/** Lo que se recibe para registrar o cambiar un grupo de pago, ya validado en su forma. */
export type SolicitudDeGrupoDePago = Omit<GrupoDePagoDto, 'id'>;
