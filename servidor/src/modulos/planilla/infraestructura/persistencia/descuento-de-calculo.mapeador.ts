import { sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { DescuentoDeCalculo } from '../../dominio/calculo/entrada.js';
import type { PlanillaParaLeer } from '../../aplicacion/puertos/puertos-de-calculo.js';
import { saldoDelDescuento } from '../../dominio/abonos/saldo-del-descuento.js';
import { cuotaDelVale } from '../../dominio/vale-del-periodo.js';
import { primerDiaDelMes, ultimoDiaDelMes } from '../../dominio/periodos-de-planilla.js';
import type { SumasDeAbonos } from './abonos-de-descuentos.drizzle.js';
import { descuentosProgramados } from './descuentos-programados.tablas.js';

export type Fila = typeof descuentosProgramados.$inferSelect & { registradoEn: string };

/** El momento del registro con sus microsegundos (un `Date` los perdería), que ordena como texto. */
export const registradoEn = sql<string>`to_char(${descuentosProgramados.creadoEn} at time zone 'UTC', 'YYYY-MM-DD HH24:MI:SS.US')`;

type FilaDescontada = { descuento_id: string; tomado: string; en_el_mes: string; en_finiquitos: string };

/** Lo que las otras planillas tomaron de un descuento (centavos): en total, en el mes y en otros finiquitos. */
export interface Descontado {
  tomado: number;
  delMes: number;
  enFiniquitos: number;
}

const descontadoDeLaFila = (fila: FilaDescontada): Descontado => ({
  tomado: aCentavos(fila.tomado),
  delMes: aCentavos(fila.en_el_mes),
  enFiniquitos: aCentavos(fila.en_finiquitos),
});

/** Lo descontado por las otras planillas de cada descuento: lo tomado, aprobado o aún calculado (el saldo) y lo del mes (el tope mensual). */
export async function descontadoDe(
  planilla: PlanillaParaLeer,
  trabajadorIds: string[],
): Promise<Map<string, Descontado>> {
  const ids = sql.join(
    trabajadorIds.map((id) => sql`${id}::uuid`),
    sql`, `,
  );
  const consulta = sql`select * from planilla.descontado_de_los_descuentos(${planilla.planillaId}::uuid, array[${ids}]::uuid[], ${primerDiaDelMes(planilla.hasta)}::date, ${ultimoDiaDelMes(planilla.hasta)}::date)`;
  const { rows } = await transaccionEnCurso().execute<FilaDescontada>(consulta);
  return new Map(rows.map((fila) => [fila.descuento_id, descontadoDeLaFila(fila)]));
}

/** El saldo del motor: el monto total menos lo tomado por las planillas y los abonos, más los reintegros. */
function saldoDeCalculo(fila: Fila, tomado: number, abonos: SumasDeAbonos | undefined): number | null {
  return saldoDelDescuento({
    montoTotalCentavos: fila.montoTotal === null ? null : aCentavos(fila.montoTotal),
    tomadoCentavos: tomado,
    abonadoCentavos: abonos?.abonado ?? 0,
    reintegradoCentavos: abonos?.reintegrado ?? 0,
  });
}

/** El monto que la orden manda retener de la liquidación menos lo que ya tomó otro finiquito: es uno por persona. */
function montoEnLaLiquidacionDe(fila: Fila, descontado: Descontado | undefined): number | null {
  if (fila.montoEnLaLiquidacion === null) return null;
  return Math.max(0, aCentavos(fila.montoEnLaLiquidacion) - (descontado?.enFiniquitos ?? 0));
}

/** La cuota de la planilla: la escrita o, en un vale del período, la que sale de lo que su planilla ya tomó (§37.5 c). */
function cuotaDe(
  fila: Fila,
  planilla: PlanillaParaLeer,
  { saldo, delVale }: { saldo: number | null; delVale: number },
): number | null {
  if (fila.forma !== 'vale_del_periodo') return fila.cuota === null ? null : aCentavos(fila.cuota);
  return cuotaDelVale({
    esDeSuPeriodo: fila.fechaDeInicio >= planilla.desde && fila.fechaDeInicio <= planilla.hasta,
    montoTotalCentavos: aCentavos(fila.montoTotal ?? '0'),
    saldoCentavos: saldo ?? 0,
    tomadoEnSuPeriodoCentavos: delVale,
    periodosMinimos: fila.periodosMinimosDelPlan ?? 5,
  });
}

export function aDescuentoDeCalculo(
  fila: Fila,
  planilla: PlanillaParaLeer,
  sumas: { descontado: Descontado | undefined; abonos: SumasDeAbonos | undefined; delVale: number | undefined },
): DescuentoDeCalculo {
  const { descontado, abonos, delVale } = sumas;
  const saldo = saldoDeCalculo(fila, descontado?.tomado ?? 0, abonos);
  const cuota = cuotaDe(fila, planilla, { saldo, delVale: delVale ?? 0 });
  return {
    ...ordenDe(fila),
    cuota,
    saldo,
    descontadoEnElMes: descontado?.delMes ?? 0,
    montoEnLaLiquidacion: montoEnLaLiquidacionDe(fila, descontado),
  };
}

/** Lo que el cálculo toma tal cual de lo registrado. */
const ordenDe = (fila: Fila) => ({
  id: fila.id,
  conceptoId: fila.conceptoId,
  clase: fila.clase,
  forma: fila.forma,
  porcentaje: fila.porcentaje,
  fechaDeInicio: fila.fechaDeInicio,
  fechaDeNotificacion: fila.fechaDeNotificacion,
  constanciaFecha: fila.constanciaFecha,
  fechaDeEntregaAnterior: fila.fechaDeEntregaAnterior,
  fechaDePago: fila.fechaDePago,
  registradoEn: fila.registradoEn,
  alcanzaAguinaldoYBono14: fila.alcanzaAguinaldoYBono14,
  incluyeBonificacion: fila.incluyeBonificacion,
  alimentosAtrasadosDesde: fila.alimentosAtrasadosDesde,
  beneficiarioTerceroId: fila.beneficiarioTerceroId,
  enLaLiquidacion: fila.enLaLiquidacion,
  alcanzaIndemnizacion: fila.alcanzaIndemnizacion,
});
