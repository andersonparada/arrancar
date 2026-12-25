import { sql } from 'drizzle-orm';
import { check, index, uniqueIndex, type AnyPgColumn } from 'drizzle-orm/pg-core';

type Columnas = Record<
  | 'trabajadorId'
  | 'clase'
  | 'forma'
  | 'cuota'
  | 'porcentaje'
  | 'montoTotal'
  | 'juzgado'
  | 'expediente'
  | 'fechaDeNotificacion'
  | 'alimentosAtrasadosDesde'
  | 'autorizacionEscrita'
  | 'alcanzaAguinaldoYBono14'
  | 'incluyeBonificacion'
  | 'estado'
  | 'motivo'
  | 'formaDePago'
  | 'movimientoId'
  | 'pagador'
  | 'pagadoPor'
  | 'fechaDePago'
  | 'cubiertoEnPlanillaId'
  | 'causaDelCierre'
  | 'resolucionDeCierreId',
  AnyPgColumn
>;

const CLASES = sql.raw(
  [
    'embargo_alimentos',
    'embargo_comun',
    'anticipo',
    'deuda_con_el_patrono',
    'prestamo_de_tercero',
    'cuota_sindical',
    'otro_voluntario',
  ]
    .map((clase) => `'${clase}'`)
    .join(', '),
);

/** La forma de la cuota y las clases: cada forma lleva solo lo suyo y el monto total nunca es cero. */
function reglasDeLaCuota(t: Columnas) {
  return [
    check('descuentos_clase_valida', sql`${t.clase} in (${CLASES})`),
    check('descuentos_forma_valida', sql`${t.forma} in ('cuota', 'porcentaje', 'monto_mensual', 'vale_del_periodo')`),
    check(
      'descuentos_forma_con_su_cuota',
      sql`(${t.forma} = 'porcentaje' and ${t.porcentaje} > 0 and ${t.porcentaje} <= 100 and ${t.cuota} is null)
        or (${t.forma} in ('cuota', 'monto_mensual') and ${t.cuota} > 0 and ${t.porcentaje} is null)
        or (${t.forma} = 'vale_del_periodo' and ${t.cuota} is null and ${t.porcentaje} is null)`,
    ),
    check('descuentos_vale_solo_de_anticipo', sql`${t.forma} <> 'vale_del_periodo' or ${t.clase} = 'anticipo'`),
    check('descuentos_monto_total_positivo', sql`${t.montoTotal} is null or ${t.montoTotal} > 0`),
    check(
      'descuentos_condonable_con_total',
      sql`${t.clase} not in ('anticipo', 'deuda_con_el_patrono') or ${t.montoTotal} is not null`,
    ),
  ];
}

/** Lo propio del embargo, la autorización de los voluntarios y el estado. */
function reglasDeLaClase(t: Columnas) {
  return [
    check(
      'descuentos_embargo_con_su_orden',
      sql`(${t.clase} in ('embargo_alimentos', 'embargo_comun')
          and char_length(trim(${t.juzgado})) between 1 and 120
          and char_length(trim(${t.expediente})) between 1 and 60
          and ${t.fechaDeNotificacion} is not null)
        or (${t.clase} not in ('embargo_alimentos', 'embargo_comun')
          and ${t.juzgado} is null and ${t.expediente} is null and ${t.fechaDeNotificacion} is null
          and not ${t.alcanzaAguinaldoYBono14} and not ${t.incluyeBonificacion})`,
    ),
    check(
      'descuentos_alimentos_atrasados_solo_de_alimentos',
      sql`${t.alimentosAtrasadosDesde} is null or ${t.clase} = 'embargo_alimentos'`,
    ),
    check(
      'descuentos_voluntario_con_autorizacion',
      sql`${t.clase} not in ('prestamo_de_tercero', 'otro_voluntario') or ${t.autorizacionEscrita}`,
    ),
  ];
}

/** El estado y su motivo; lo que cubrió una planilla es siempre «terminado». */
function reglasDelEstado(t: Columnas) {
  return [
    check('descuentos_estado_valido', sql`${t.estado} in ('vigente', 'por_pagar', 'terminado', 'anulado')`),
    check(
      'descuentos_anulado_con_motivo',
      sql`${t.estado} in ('vigente', 'por_pagar') or ${t.cubiertoEnPlanillaId} is not null or char_length(trim(${t.motivo})) between 5 and 300`,
    ),
    check(
      'descuentos_por_pagar_sin_pago',
      sql`${t.estado} <> 'por_pagar' or (${t.clase} = 'anticipo' and ${t.formaDePago} is null)`,
    ),
    check('descuentos_cubierto_solo_terminado', sql`${t.cubiertoEnPlanillaId} is null or ${t.estado} = 'terminado'`),
  ];
}

/** El pago del anticipo: solo un anticipo lo lleva y cada forma lleva lo suyo (movimiento o pagador). */
function reglasDelPago(t: Columnas) {
  return [
    check(
      'descuentos_pago_de_anticipo',
      sql`(${t.formaDePago} is null and ${t.movimientoId} is null and ${t.pagador} is null and ${t.fechaDePago} is null
          and ${t.pagadoPor} is null)
        or (${t.clase} = 'anticipo' and ${t.fechaDePago} is not null
          and ((${t.formaDePago} in ('transferencia', 'cheque') and ${t.movimientoId} is not null and ${t.pagador} is null)
            or (${t.formaDePago} = 'efectivo_sin_banco' and ${t.movimientoId} is null and char_length(trim(${t.pagador})) between 3 and 150)
            or (${t.formaDePago} = 'efectivo_de_retiro' and ${t.movimientoId} is null and ${t.pagador} is null
              and ${t.pagadoPor} is not null)))`,
    ),
  ];
}

/** Las reglas de forma de un descuento programado. */
export const reglasDeDescuento = (t: Columnas) => [
  ...reglasDeLaCuota(t),
  ...reglasDeLaClase(t),
  ...reglasDelEstado(t),
  ...reglasDelPago(t),
  check(
    'descuentos_resolucion_de_cierre',
    sql`${t.resolucionDeCierreId} is null or (${t.clase} in ('embargo_alimentos', 'embargo_comun')
      and ${t.estado} = 'terminado' and coalesce(${t.causaDelCierre} = 'manual', false))`,
  ),
];

/** Los índices de las consultas: por persona y estado, el orden de los embargos y el movimiento de un anticipo. */
export function indicesDeDescuento(t: Columnas & Record<'empresaId' | 'constanciaNumero', AnyPgColumn>) {
  return [
    index('descuentos_resolucion_de_cierre_idx')
      .on(t.resolucionDeCierreId)
      .where(sql`${t.resolucionDeCierreId} is not null`),
    index('descuentos_fecha_de_pago_idx')
      .on(t.empresaId, t.fechaDePago)
      .where(sql`${t.fechaDePago} is not null`),
    /** Para avisar `documento_repetido`; no es único. */
    index('descuentos_documento_idx')
      .on(t.empresaId, t.clase, sql`lower(regexp_replace(${t.constanciaNumero}, '\\s+', '', 'g'))`)
      .where(sql`${t.constanciaNumero} is not null and ${t.estado} <> 'anulado'`),
    index('descuentos_trabajador_idx').on(t.trabajadorId, t.clase, t.fechaDeNotificacion),
    index('descuentos_estado_idx').on(t.empresaId, t.estado),
    uniqueIndex('descuentos_movimiento_unico')
      .on(t.movimientoId)
      .where(sql`${t.movimientoId} is not null`),
  ];
}
