import type { DebitoDelMes } from './filas-de-reportes.js';
import { mesesDelRango, type RangoDePeriodos } from './rango-de-periodos.js';

const mesEnCero = (periodo: string): DebitoDelMes => ({
  periodo,
  bienes: 0,
  servicios: 0,
  exentoYNoAfecto: 0,
  exportacion: 0,
  debitoDeFacturas: 0,
  debitoDeNotasDeDebito: 0,
  debitoDeNotasDeCredito: 0,
  debitoFiscal: 0,
});

/** El débito neto del mes: las facturas y las notas de débito suman; las de crédito (ya negativas) restan. */
export const debitoFiscalDelMes = (
  mes: Pick<DebitoDelMes, 'debitoDeFacturas' | 'debitoDeNotasDeDebito' | 'debitoDeNotasDeCredito'>,
): number => mes.debitoDeFacturas + mes.debitoDeNotasDeDebito + mes.debitoDeNotasDeCredito;

/** Un renglón por cada mes del rango, también los sin ventas (en cero), con el débito neto calculado. */
export function debitoDelRango(rango: RangoDePeriodos, mesesConVentas: readonly DebitoDelMes[]): DebitoDelMes[] {
  const porPeriodo = new Map(mesesConVentas.map((mes) => [mes.periodo, mes]));
  return mesesDelRango(rango).map((periodo) => {
    const mes = porPeriodo.get(periodo) ?? mesEnCero(periodo);
    return { ...mes, debitoFiscal: debitoFiscalDelMes(mes) };
  });
}
