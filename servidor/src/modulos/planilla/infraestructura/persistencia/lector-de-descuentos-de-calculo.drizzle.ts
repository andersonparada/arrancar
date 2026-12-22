import { and, inArray, lte, eq } from 'drizzle-orm';
import { sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { DescuentoDeCalculo } from '../../dominio/calculo/entrada.js';
import type { LectorDeDescuentosDeCalculo, PlanillaParaLeer } from '../../aplicacion/puertos/puertos-de-calculo.js';
import { saldoDelDescuento } from '../../dominio/abonos/saldo-del-descuento.js';
import { cuotaDelVale } from '../../dominio/vale-del-periodo.js';
import { primerDiaDelMes, ultimoDiaDelMes } from '../../dominio/periodos-de-planilla.js';
import { sumasDeAbonosPorDescuento, type SumasDeAbonos } from './abonos-de-descuentos.drizzle.js';
import { descuentosProgramados } from './descuentos-programados.tablas.js';
import { tomadoEnElPeriodoDeLosVales } from './vales-de-calculo.drizzle.js';

type Fila = typeof descuentosProgramados.$inferSelect;

/** Lo descontado por las otras planillas de cada descuento: lo tomado, aprobado o aún calculado (el saldo) y lo del mes (el tope mensual). */
async function descontadoDe(
  planilla: PlanillaParaLeer,
  trabajadorIds: string[],
): Promise<Map<string, { tomado: number; delMes: number }>> {
  const ids = sql.join(
    trabajadorIds.map((id) => sql`${id}::uuid`),
    sql`, `,
  );
  const consulta = sql`select * from planilla.descontado_de_los_descuentos(${planilla.planillaId}::uuid, array[${ids}]::uuid[], ${primerDiaDelMes(planilla.hasta)}::date, ${ultimoDiaDelMes(planilla.hasta)}::date)`;
  const { rows } = await transaccionEnCurso().execute<{ descuento_id: string; tomado: string; en_el_mes: string }>(
    consulta,
  );
  return new Map(
    rows.map((fila) => [fila.descuento_id, { tomado: aCentavos(fila.tomado), delMes: aCentavos(fila.en_el_mes) }]),
  );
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

/** Lo que la orden del embargo dice que alcanza y desde cuándo. */
const alcanceDe = (fila: Fila) => ({
  fechaDeNotificacion: fila.fechaDeNotificacion,
  alcanzaAguinaldoYBono14: fila.alcanzaAguinaldoYBono14,
  incluyeBonificacion: fila.incluyeBonificacion,
  alimentosAtrasadosDesde: fila.alimentosAtrasadosDesde,
});

function aDescuentoDeCalculo(
  fila: Fila,
  planilla: PlanillaParaLeer,
  sumas: {
    descontado: { tomado: number; delMes: number } | undefined;
    abonos: SumasDeAbonos | undefined;
    delVale: number | undefined;
  },
): DescuentoDeCalculo {
  const { descontado, abonos, delVale } = sumas;
  const saldo = saldoDeCalculo(fila, descontado?.tomado ?? 0, abonos);
  const cuota = cuotaDe(fila, planilla, { saldo, delVale: delVale ?? 0 });
  return {
    ...alcanceDe(fila),
    id: fila.id,
    conceptoId: fila.conceptoId,
    clase: fila.clase,
    forma: fila.forma,
    cuota,
    porcentaje: fila.porcentaje,
    saldo,
    descontadoEnElMes: descontado?.delMes ?? 0,
    fechaDeInicio: fila.fechaDeInicio,
  };
}

/**
 * Los descuentos programados vigentes de las personas de la planilla que ya empezaron, con su saldo y lo descontado en el
 * mes. Calcular exige ver todas las personas del período, así que se leen sin pensar en el alcance; lo ya descontado por
 * otras planillas viene de una función de la base que suma sin limitar por localidad ni grupo.
 */
export class LectorDeDescuentosDeCalculoDrizzle implements LectorDeDescuentosDeCalculo {
  async de(planilla: PlanillaParaLeer, trabajadorIds: string[]): Promise<Map<string, DescuentoDeCalculo[]>> {
    const resultado = new Map<string, DescuentoDeCalculo[]>(trabajadorIds.map((id) => [id, []]));
    if (trabajadorIds.length === 0) return resultado;
    const filas = await transaccionEnCurso()
      .select()
      .from(descuentosProgramados)
      .where(
        and(
          inArray(descuentosProgramados.trabajadorId, trabajadorIds),
          eq(descuentosProgramados.estado, 'vigente'),
          lte(descuentosProgramados.fechaDeInicio, planilla.hasta),
        ),
      );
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
