import type { CuentaDeEstado } from '../../dominio/estados/estado.js';
import type { RangoDeFechas } from './puertos-de-reportes.js';

/** Las cuentas y los saldos con que se arman los estados financieros: solo cuentan las partidas contabilizadas. */
export interface ConsultasDeEstados {
  /** Todas las cuentas de la empresa, en orden de código. */
  cuentas(): Promise<CuentaDeEstado[]>;
  /** Debe − Haber acumulado de todo lo contabilizado hasta la fecha (con las partidas de cierre), por cuenta con movimiento. */
  saldosAFecha(corte: string): Promise<Map<string, number>>;
  /** Debe − Haber de lo contabilizado en el rango, por cuenta; con `incluirCierre: false` deja fuera las partidas de cierre. */
  movimientosDelRango(rango: RangoDeFechas, opciones: { incluirCierre: boolean }): Promise<Map<string, number>>;
  /** Debe − Haber de las partidas de apertura contabilizadas (el inventario inicial), por cuenta. */
  saldosDeLaApertura(): Promise<Map<string, number>>;
}
