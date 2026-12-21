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
