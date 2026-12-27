/** Lo que se pide para devolver lo descontado de más. */
export interface SolicitudDeReintegro {
  /** En quetzales. */
  monto: string;
  /** `AAAA-MM-DD`: hoy si falta; nunca futura. */
  fecha?: string | null | undefined;
  motivo: string;
  /** Devolverlo con la próxima planilla aunque se paguen por Bancos: solo si Bancos pide aprobación para este pago. */
  conLaPlanilla?: boolean | undefined;
  /** Por Bancos, o en efectivo lo retenido de un embargo a quien ya no trabaja aquí si Bancos no está activo. */
  forma?: 'transferencia' | 'cheque' | 'por_banco' | 'efectivo' | undefined;
  /** Quien firma de recibido, en efectivo. */
  recibidoPor?: string | null | undefined;
  cuentaBancariaId?: string | null | undefined;
  chequeraId?: string | null | undefined;
  chequeId?: string | null | undefined;
  referencia?: string | null | undefined;
}
