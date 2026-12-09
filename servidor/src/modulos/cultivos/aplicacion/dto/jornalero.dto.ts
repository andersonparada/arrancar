/** Jornalero tal como lo ve el usuario en pantalla. */
export interface JornaleroDto {
  id: string;
  nombre: string;
  dpi: string | null;
  terceroId: string | null;
  afiliadoIgss: boolean;
  numeroDeAfiliacion: string | null;
  activo: boolean;
}

/** Lo que se recibe para registrar o cambiar un jornalero, ya validado en su forma. */
export type SolicitudDeJornalero = Omit<JornaleroDto, 'id'>;
