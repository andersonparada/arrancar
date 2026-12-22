/** Un renglón del saldo inicial como se escribe: el rubro y su costo acumulado al corte (dinero como texto). */
export interface SolicitudDeRenglonDeSaldoInicial {
  rubroId: string;
  monto: string;
}

/** Lo que se recibe para cargar el costo acumulado de un ciclo al corte (carga inicial). */
export interface SolicitudDeSaldoInicial {
  fechaDeCorte: string;
  renglones: SolicitudDeRenglonDeSaldoInicial[];
}

/** El saldo inicial tal como quedó cargado. */
export interface SaldoInicialCargadoDto {
  cicloId: string;
  fechaDeCorte: string;
  renglones: SolicitudDeRenglonDeSaldoInicial[];
  total: string;
}

/** Lo que se pide para corregir el saldo inicial de un ciclo: el saldo nuevo completo y el porqué. */
export interface SolicitudDeCorreccionDeSaldoInicial extends SolicitudDeSaldoInicial {
  motivo: string;
}

/** El saldo inicial de un ciclo antes y después de corregirlo. */
export interface SaldoInicialCorregidoDto {
  anterior: SaldoInicialCargadoDto;
  nuevo: SaldoInicialCargadoDto;
}

/** Lo que se pide para quitar el saldo inicial de un ciclo o desligar el activo de una plantación: el porqué. */
export interface SolicitudDeMotivo {
  motivo: string;
}
