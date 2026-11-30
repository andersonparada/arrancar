/** Un corte de tarjeta tal como lo ve el usuario. */
export interface CorteDeTarjetaDto {
  id: string;
  cuentaBancariaId: string;
  fechaDeCorte: string;
  fechaLimiteDePago: string;
  /** Como lo dice el emisor: positivo = a cargo de la empresa («Saldo por pagar»). */
  saldoAlCorte: string;
  pagoMinimo: string | null;
  /** El pago que evita intereses. */
  pagoDeContado: string | null;
  observaciones: string | null;
  /** La conciliación que usa este corte; `null` si aún no se concilia (entonces se puede eliminar). */
  conciliacionId: string | null;
}

/** Lo que se recibe para registrar o corregir un corte, ya validado en su forma. */
export interface SolicitudDeCorte {
  fechaDeCorte: string;
  fechaLimiteDePago: string;
  saldoAlCorte: string;
  pagoMinimo?: string | null;
  pagoDeContado?: string | null;
  observaciones?: string | null;
}
