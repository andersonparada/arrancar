/** Un cargo del estado de cuenta de una tarjeta que nadie ha documentado todavía (§4.6). */
export interface ConsumoPorDocumentarDto {
  movimientoId: string;
  cuentaBancariaId: string;
  cuentaBancariaNombre: string;
  fecha: string;
  monto: string;
  beneficiario: string | null;
  referencia: string | null;
  observaciones: string | null;
  /** Días desde el cargo hasta hoy: cuánto lleva sin documento. */
  diasSinDocumentar: number;
  /** Si el emisor ya lo facturó y una conciliación autorizada lo marcó. */
  conciliado: boolean;
}

/** Lo que el usuario puede acotar: una tarjeta y las fechas del cargo (incluidas). */
export interface FiltroDeConsumosPorDocumentar {
  cuentaBancariaId?: string;
  desde?: string;
  hasta?: string;
}

/** El reporte «Consumos de tarjeta por documentar», del más antiguo al más reciente. */
export interface ReporteDeConsumosPorDocumentarDto {
  totalDeConsumos: number;
  montoTotal: string;
  consumos: ConsumoPorDocumentarDto[];
}
