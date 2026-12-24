import { and, asc, eq, getTableColumns, inArray, lte, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { DescuentoDeCalculo } from '../../dominio/calculo/entrada.js';
import type { OrdenParaMedir } from '../../dominio/calculo/orden-para-medir.js';
import type {
  CorteDelFiniquito,
  LectorDeDescuentosDeCalculo,
  PlanillaParaLeer,
} from '../../aplicacion/puertos/puertos-de-calculo.js';
import { PlanillaFueraDeAlcance } from '../../dominio/errores-de-planilla.js';
import { sumasDeAbonosPorDescuento } from './abonos-de-descuentos.drizzle.js';
import { aDescuentoDeCalculo, descontadoDe, registradoEn } from './descuento-de-calculo.mapeador.js';
import { descuentosProgramados } from './descuentos-programados.tablas.js';
import { ordenesParaMedir } from './ordenes-para-medir.drizzle.js';
import { tomadoEnElPeriodoDeLosVales } from './vales-de-calculo.drizzle.js';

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

/** Los descuentos que le tocan a la planilla: los que ya empezaron o, en un finiquito, los que entran en la relación. */
const yaEmpezo = (planilla: PlanillaParaLeer, finiquito: CorteDelFiniquito | undefined) =>
  finiquito === undefined
    ? lte(descuentosProgramados.fechaDeInicio, planilla.hasta)
    : sql`planilla.entra_al_finiquito(${descuentosProgramados.id}, ${finiquito.fechaDeFin}::date, ${finiquito.notificadosHasta}::date)`;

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

  ordenesDeEmbargo(planilla: PlanillaParaLeer, trabajadorIds: string[]): Promise<Map<string, OrdenParaMedir[]>> {
    return ordenesParaMedir(planilla, trabajadorIds);
  }
}
