/** El último cambio de una variable de aprobación de Bancos, como lo ve quien aprueba. */
export interface CambioDeControlDto {
  clave: string;
  /** El valor que regía antes del cambio, también el predeterminado. */
  valorAnterior: unknown;
  /** El que quedó rigiendo (al restablecer, el que se hereda). */
  valorVigente: unknown;
  motivo: string;
  usuarioNombre: string;
  /** Fecha y hora del cambio, en ISO 8601. */
  cambiadoEn: string;
}
