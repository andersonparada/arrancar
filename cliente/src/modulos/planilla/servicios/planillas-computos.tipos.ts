/** El cómputo de las prestaciones de un finiquito, como lo manda el servidor. */

export type PrestacionDeFiniquito = 'aguinaldo' | 'bono_14' | 'vacaciones';
export type MetodoDeComputo = 'salario_vigente' | 'promedio' | 'doceava';

/**
 * El detalle de una prestación del finiquito de un recibo (§23.4.4). El dinero viaja como texto y sale `null` sin
 * `planilla.montos.ver`; los días y las fechas siempre llegan.
 */
export interface ComputoDeFiniquito {
  reciboId: string;
  prestacion: PrestacionDeFiniquito;
  periodoDePrestacion: string | null;
  computoDesde: string;
  computoHasta: string;
  diasComputados: string;
  ventanaDesde: string;
  ventanaHasta: string;
  metodo: MetodoDeComputo;
  baseDeLaVentana: string | null;
  salarioUsado: string | null;
  salarioAlternativo: string | null;
  divisorAnual: number;
  diasDeDerecho: string | null;
  diasGozados: string | null;
  diasPendientesIniciales: string | null;
  calculado: string | null;
  yaPagado: string | null;
  yaPagadoPorCondicion: string | null;
  saldoInicialAl: string | null;
  yaPagadoPorSaldoInicial: string | null;
  pendienteDelSaldoInicial: string | null;
  cerradoAlCorte: boolean;
  diasDelSaldoInicial: string | null;
  diasACuentaDelSaldoInicial: string | null;
  /** En las vacaciones, los días que se pagan; `null` en aguinaldo y Bono 14. */
  diasPagados: string | null;
  /** La cuenta año por año de las vacaciones de quien gana comisión. */
  cuentaPorAnio?: string | null;
  /** Los días suspendidos que se sacaron del promedio y de cuántos; `null` si no hubo. */
  diasSuspendidos: number | null;
  diasDelPromedio: number | null;
  monto: string | null;
  provisionado: string | null;
}
