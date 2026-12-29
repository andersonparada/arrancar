/* El Balance de comprobación tal como lo devuelve el servidor. */

export interface SaldoEnColumnas {
  deudor: string;
  acreedor: string;
}

export interface FilaDelBalance {
  cuentaId: string;
  codigo: string;
  nombre: string;
  nivel: number;
  esDeDetalle: boolean;
  saldoInicial: SaldoEnColumnas;
  debe: string;
  haber: string;
  saldoFinal: SaldoEnColumnas;
}

export interface BalanceDeComprobacion {
  desde: string;
  hasta: string;
  /** El año del corte ya tiene partida de cierre. */
  ejercicioCerrado: boolean;
  antesDelCierre: boolean;
  filas: FilaDelBalance[];
  totales: { saldoInicial: SaldoEnColumnas; debe: string; haber: string; saldoFinal: SaldoEnColumnas };
  cuadra: boolean;
}
