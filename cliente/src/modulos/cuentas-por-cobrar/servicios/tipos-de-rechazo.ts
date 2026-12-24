/** Lo que se envía para registrar el rechazo de un cheque. */
export interface SolicitudDeRechazo {
  motivo: string;
  fecha: string;
  cuentaBancariaId?: string;
  sinDebitoEnElBanco?: boolean;
  /** Solo si el cheque era de un turno que sigue abierto: ya salió con un depósito o un traslado registrado. */
  yaSalioDeLaCaja?: boolean;
}

/** Lo que hay que saber antes de rechazar un cheque. */
export interface PreparacionDelRechazo {
  preguntaPorLaCaja: { responsable: string } | null;
  /** En cuántos recibos salió el cheque: se rechazan todos. */
  recibos: number;
  /** Lo que de esos recibos ya se le devolvió al cliente. */
  devoluciones: DevolucionDelRechazo[];
  /** Todo lo que se le quedará debiendo: lo que cubrieron los recibos más lo devuelto. */
  deudaDespues: string;
}

export interface DevolucionDelRechazo {
  numero: string;
  fecha: string;
  medio: string;
  monto: string;
}
