import { and, asc, eq, getTableColumns, inArray, lte, sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { DescuentoDeCalculo } from '../../dominio/calculo/entrada.js';
import type {
  CorteDelFiniquito,
  LectorDeDescuentosDeCalculo,
  PlanillaParaLeer,
} from '../../aplicacion/puertos/puertos-de-calculo.js';
import { saldoDelDescuento } from '../../dominio/abonos/saldo-del-descuento.js';
import { cuotaDelVale } from '../../dominio/vale-del-periodo.js';
import { PlanillaFueraDeAlcance } from '../../dominio/errores-de-planilla.js';
import { primerDiaDelMes, ultimoDiaDelMes } from '../../dominio/periodos-de-planilla.js';
import { sumasDeAbonosPorDescuento, type SumasDeAbonos } from './abonos-de-descuentos.drizzle.js';
import { descuentosProgramados } from './descuentos-programados.tablas.js';
import { tomadoEnElPeriodoDeLosVales } from './vales-de-calculo.drizzle.js';

type Fila = typeof descuentosProgramados.$inferSelect & { registradoEn: string };

/** El momento del registro con sus microsegundos (un `Date` los perdería), que ordena como texto. */
const registradoEn = sql<string>`to_char(${descuentosProgramados.creadoEn} at time zone 'UTC', 'YYYY-MM-DD HH24:MI:SS.US')`;

type FilaDescontada = { descuento_id: string; tomado: string; en_el_mes: string; en_finiquitos: string };

/** Lo que las otras planillas tomaron de un descuento (centavos): en total, en el mes y en otros finiquitos. */
interface Descontado {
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
async function descontadoDe(planilla: PlanillaParaLeer, trabajadorIds: string[]): Promise<Map<string, Descontado>> {
  const ids = sql.join(
    trabajadorIds.map((id) => sql`${id}::uuid`),
    sql`, `,
  );
  const consulta = sql`select * from planilla.descontado_de_los_descuentos(${planilla.planillaId}::uuid, array[${ids}]::uuid[], ${primerDiaDelMes(planilla.hasta)}::date, ${ultimoDiaDelMes(planilla.hasta)}::date)`;
  const { rows } = await transaccionEnCurso().execute<FilaDescontada>(consulta);
  return new Map(rows.map((fila) => [fila.descuento_id, descontadoDeLaFila(fila)]));
}

/** La función de la base cuenta los descuentos vigentes sin limitar por alcance: si aquí se ven menos, se rechaza. */
async function exigirTodosALaVista(trabajadorIds: string[]): Promise<void> {
  const ids = sql.join(
    trabajadorIds.map((id) => sql`${id}::uuid`),
    sql`, `,
  );
  const transaccion = transaccionEnCurso();
  const { rows } = await transaccion.execute<{ total: string }>(
    sql`select planilla.descuentos_vigentes_de(array[${ids}]::uuid[]) as total`,
  );
  const visibles = await transaccion.$count(
    descuentosProgramados,
    and(inArray(descuentosProgramados.trabajadorId, trabajadorIds), eq(descuentosProgramados.estado, 'vigente')),
  );
  if (Number(rows[0]?.total) !== visibles) throw new PlanillaFueraDeAlcance();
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

/** Los descuentos que le tocan a la planilla: los que ya empezaron o, en un finiquito, los que entran en la relación. */
const yaEmpezo = (planilla: PlanillaParaLeer, finiquito: CorteDelFiniquito | undefined) =>
  finiquito === undefined
    ? lte(descuentosProgramados.fechaDeInicio, planilla.hasta)
    : sql`planilla.entra_al_finiquito(${descuentosProgramados.id}, ${finiquito.fechaDeFin}::date, ${finiquito.notificadosHasta}::date)`;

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

function aDescuentoDeCalculo(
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
  enLaLiquidacion: fila.enLaLiquidacion,
  alcanzaIndemnizacion: fila.alcanzaIndemnizacion,
});

/** Los descuentos vigentes de esas personas que ya empezaron. */
const vigentesDe = (planilla: PlanillaParaLeer, trabajadorIds: string[], finiquito?: CorteDelFiniquito) =>
  transaccionEnCurso()
    .select({ ...getTableColumns(descuentosProgramados), registradoEn })
    .from(descuentosProgramados)
    .where(
      and(
        inArray(descuentosProgramados.trabajadorId, trabajadorIds),
        eq(descuentosProgramados.estado, 'vigente'),
        yaEmpezo(planilla, finiquito),
      ),
    )
    .orderBy(
      asc(descuentosProgramados.fechaDeInicio),
      asc(descuentosProgramados.creadoEn),
      asc(descuentosProgramados.id),
    );

/**
 * Los descuentos programados vigentes de las personas de la planilla que ya empezaron, con su saldo y lo descontado en el
 * mes. El descuento está en la ubicación de la ficha; si aun así la RLS oculta alguno, se rechaza. Lo ya descontado por
 * otras planillas viene de una función de la base que suma sin limitar por localidad ni grupo.
 * @throws PlanillaFueraDeAlcance
 */
export class LectorDeDescuentosDeCalculoDrizzle implements LectorDeDescuentosDeCalculo {
  async de(
    planilla: PlanillaParaLeer,
    trabajadorIds: string[],
    finiquito?: CorteDelFiniquito,
  ): Promise<Map<string, DescuentoDeCalculo[]>> {
    const resultado = new Map<string, DescuentoDeCalculo[]>(trabajadorIds.map((id) => [id, []]));
    if (trabajadorIds.length === 0) return resultado;
    await exigirTodosALaVista(trabajadorIds);
    const filas = await vigentesDe(planilla, trabajadorIds, finiquito);
    const descontado = await descontadoDe(planilla, trabajadorIds);
    const abonos = await sumasDeAbonosPorDescuento(filas.map((fila) => fila.id));
    const vales = await tomadoEnElPeriodoDeLosVales(planilla.planillaId, trabajadorIds);
    for (const fila of filas) {
      const sumas = { descontado: descontado.get(fila.id), abonos: abonos.get(fila.id), delVale: vales.get(fila.id) };
      resultado.get(fila.trabajadorId)?.push(aDescuentoDeCalculo(fila, planilla, sumas));
    }
    return resultado;
  }
}
