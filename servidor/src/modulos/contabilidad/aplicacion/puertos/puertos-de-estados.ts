import type { CuentaDeEstado } from '../../dominio/estados/estado.js';
import type { RangoDeFechas } from './puertos-de-reportes.js';

/** Las cuentas y los saldos con que se arman los estados financieros: solo cuentan las partidas contabilizadas. */
export interface ConsultasDeEstados {
  /** Todas las cuentas de la empresa, en orden de código. */
  cuentas(): Promise<CuentaDeEstado[]>;
  /** Debe − Haber acumulado de todo lo contabilizado hasta la fecha (con las partidas de cierre), por cuenta con movimiento. */
  saldosAFecha(corte: string): Promise<Map<string, number>>;
  /**
   * Debe − Haber con que arranca el rango: lo contabilizado antes de `desde` más las aperturas del rango, que son el
   * saldo inicial y no un movimiento (NIIF Pymes secc. 6 y 7).
   */
  saldosAlInicio(rango: RangoDeFechas): Promise<Map<string, number>>;
  /**
   * Debe − Haber de lo contabilizado en el rango, por cuenta, sin las partidas de apertura (son saldo inicial);
   * con `incluirCierre: false` deja fuera también las partidas de cierre. Con `omitirSoloPatrimonio`, si ya hay un
   * cierre hasta el fin del rango, deja fuera las partidas que solo mueven patrimonio (el traslado, la reserva legal).
   */
  movimientosDelRango(
    rango: RangoDeFechas,
    opciones: { incluirCierre: boolean; incluirApertura: boolean; omitirSoloPatrimonio?: boolean },
  ): Promise<Map<string, number>>;
  /** Hay una partida de cierre contabilizada hasta esa fecha: la empresa ya cerró algún ejercicio. */
  hayCierreHasta(corte: string): Promise<boolean>;
  /**
   * Debe − Haber de las aperturas del rango posteriores al 1 de enero y, con `conCierre`, de las partidas de cierre, por
   * cuenta: lo que en «Resultado del ejercicio» es del año.
   */
  saldosLlevadosAlResultado(rango: RangoDeFechas, opciones: { conCierre: boolean }): Promise<Map<string, number>>;
  /** Debe − Haber de las partidas de apertura contabilizadas (el inventario inicial), por cuenta. */
  saldosDeLaApertura(): Promise<Map<string, number>>;
  /** Lo mismo, solo de las aperturas fechadas en ese día. */
  saldosDeLaAperturaDelDia(fecha: string): Promise<Map<string, number>>;
}
