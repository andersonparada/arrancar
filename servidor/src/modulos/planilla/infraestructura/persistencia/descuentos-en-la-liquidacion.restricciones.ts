import { sql } from 'drizzle-orm';
import { check, type AnyPgColumn } from 'drizzle-orm/pg-core';

type Columnas = Record<
  'clase' | 'forma' | 'montoTotal' | 'enLaLiquidacion' | 'montoEnLaLiquidacion' | 'alcanzaIndemnizacion',
  AnyPgColumn
>;

const MEDIDAS = sql.raw(
  ['no_alcanza', 'porcentaje_de_la_orden', 'hasta_el_limite', 'monto_ordenado', 'lo_que_falta_del_mes']
    .map((m) => `'${m}'`)
    .join(', '),
);

const faltaDelMesSoloConTopeMensual = (t: Columnas) =>
  check(
    'descuentos_lo_que_falta_del_mes',
    sql`${t.enLaLiquidacion} is distinct from 'lo_que_falta_del_mes' or ${t.forma} = 'monto_mensual'`,
  );

/**
 * Cómo se retiene una orden en el finiquito (PL-8f, §37.3): la medida es obligatoria en los embargos y nula en las demás
 * clases; el monto solo existe con `monto_ordenado`; y solo la orden de alimentos que alcanza la liquidación alcanza la
 * indemnización.
 */
export const reglasDeLaLiquidacion = (t: Columnas) => [
  check(
    'descuentos_en_la_liquidacion_valida',
    sql`${t.enLaLiquidacion} is null or ${t.enLaLiquidacion} in (${MEDIDAS})`,
  ),
  check(
    'descuentos_en_la_liquidacion_de_embargos',
    sql`(${t.clase} in ('embargo_alimentos', 'embargo_comun')) = (${t.enLaLiquidacion} is not null)`,
  ),
  check(
    'descuentos_monto_en_la_liquidacion',
    sql`(${t.enLaLiquidacion} is not distinct from 'monto_ordenado') = (${t.montoEnLaLiquidacion} is not null)
      and (${t.montoEnLaLiquidacion} is null or (${t.montoEnLaLiquidacion} > 0
        and (${t.montoTotal} is null or ${t.montoEnLaLiquidacion} <= ${t.montoTotal})))
      and (${t.enLaLiquidacion} is distinct from 'porcentaje_de_la_orden' or ${t.forma} = 'porcentaje')`,
  ),
  faltaDelMesSoloConTopeMensual(t),
  check(
    'descuentos_indemnizacion_solo_de_alimentos',
    sql`not ${t.alcanzaIndemnizacion}
      or (${t.clase} = 'embargo_alimentos' and ${t.enLaLiquidacion} <> 'no_alcanza')`,
  ),
];
