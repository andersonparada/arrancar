/** Una fila del historial de cierres. */
export interface CambioDeCierreDto {
  id: string;
  accion: 'cerrar' | 'reabrir';
  cerradoHasta: string;
  motivo: string | null;
  creadoEn: string;
  creadoPor: string | null;
}

/** Hasta cuándo está cerrada Ganadería y cómo se llegó a esa fecha (lo más reciente primero). */
export interface EstadoDelCierreDto {
  cerradoHasta: string | null;
  historial: CambioDeCierreDto[];
  /** Solo al consultar: antes del inicio de la empresa no hay nada que cerrar. */
  fechaDeInicio?: string | null;
}

export interface SolicitudDeCierre {
  fecha: string;
}

export interface SolicitudDeReapertura {
  fecha: string;
  motivo: string;
}
