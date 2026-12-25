import { sql } from 'drizzle-orm';
import { check, type AnyPgColumn } from 'drizzle-orm/pg-core';

type Columnas = Record<
  | 'mes'
  | 'estado'
  | 'trabajadores'
  | 'laboral'
  | 'patronal'
  | 'irtra'
  | 'intecap'
  | 'total'
  | 'ajuste'
  | 'ajusteDeProduccion'
  | 'recargos'
  | 'numeroDePlanillaIgss'
  | 'fechaDePresentacion'
  | 'pagoMovimientoId'
  | 'fechaDePago'
  | 'fechaDeAnulacion'
  | 'motivoDeAnulacion',
  AnyPgColumn
>;

/**
 * Las reglas de una declaración del IGSS: el mes es el primer día, el total es la suma de las cuotas y cada estado lleva
 * lo suyo (presentada, el número y la fecha; pagada, además el movimiento de Bancos; anulada, su fecha y motivo).
 */
export function reglasDeDeclaracion(t: Columnas) {
  return [...reglasDeLasCifras(t), ...reglasDelEstado(t)];
}

function reglasDeLasCifras(t: Columnas) {
  return [
    check('declaraciones_mes_primer_dia', sql`extract(day from ${t.mes}) = 1`),
    check('declaraciones_estado_valido', sql`${t.estado} in ('preparada', 'presentada', 'pagada', 'anulada')`),
    check('declaraciones_trabajadores_positivos', sql`${t.trabajadores} > 0`),
    check(
      'declaraciones_cuotas_validas',
      sql`${t.laboral} >= 0 and ${t.patronal} >= 0 and ${t.irtra} >= 0 and ${t.intecap} >= 0`,
    ),
    check('declaraciones_total_cuadra', sql`${t.total} = ${t.laboral} + ${t.patronal} + ${t.irtra} + ${t.intecap}`),
    check(
      'declaraciones_ajuste_valido',
      sql`${t.ajuste} >= 0 and ${t.recargos} >= 0 and ${t.ajusteDeProduccion} between 0 and ${t.ajuste}`,
    ),
  ];
}

function reglasDelEstado(t: Columnas) {
  return [
    check(
      'declaraciones_presentacion_completa',
      sql`(${t.numeroDePlanillaIgss} is null) = (${t.fechaDePresentacion} is null)`,
    ),
    check('declaraciones_pago_completo', sql`(${t.pagoMovimientoId} is null) = (${t.fechaDePago} is null)`),
    check(
      'declaraciones_estado_con_sus_datos',
      sql`${t.estado} = 'anulada'
        or (${t.estado} = 'preparada' and ${t.numeroDePlanillaIgss} is null and ${t.pagoMovimientoId} is null)
        or (${t.estado} = 'presentada' and ${t.numeroDePlanillaIgss} is not null and ${t.pagoMovimientoId} is null)
        or (${t.estado} = 'pagada' and ${t.numeroDePlanillaIgss} is not null and ${t.pagoMovimientoId} is not null)`,
    ),
    check(
      'declaraciones_anulacion_completa',
      sql`(${t.estado} = 'anulada') = (${t.fechaDeAnulacion} is not null) and (${t.fechaDeAnulacion} is not null) = (${t.motivoDeAnulacion} is not null)`,
    ),
  ];
}
