import { sql } from 'drizzle-orm';
import { check, type AnyPgColumn } from 'drizzle-orm/pg-core';

type Columnas = Record<
  | 'numero'
  | 'forma'
  | 'monto'
  | 'movimientoId'
  | 'retiroId'
  | 'pagador'
  | 'estado'
  | 'fechaDeAnulacion'
  | 'motivoDeAnulacion'
  | 'fecha'
  | 'fechaDeEntrega'
  | 'corregidoEn'
  | 'corregidoPor'
  | 'motivoDeCorreccion',
  AnyPgColumn
>;

/** Las reglas de forma de un pago: cada forma lleva solo lo suyo (movimiento, retiro o pagador) y la anulación va completa. */
export function reglasDePago(t: Columnas) {
  return [
    check('pagos_numero_positivo', sql`${t.numero} > 0`),
    check('pagos_forma_valida', sql`${t.forma} in ('transferencia', 'cheque', 'efectivo', 'efectivo_sin_banco')`),
    check('pagos_monto_positivo', sql`${t.monto} > 0`),
    check(
      'pagos_forma_con_su_origen',
      sql`(${t.forma} in ('transferencia', 'cheque') and ${t.movimientoId} is not null and ${t.retiroId} is null and ${t.pagador} is null)
        or (${t.forma} = 'efectivo' and ${t.retiroId} is not null and ${t.movimientoId} is null and ${t.pagador} is null)
        or (${t.forma} = 'efectivo_sin_banco' and ${t.pagador} is not null and ${t.movimientoId} is null and ${t.retiroId} is null)`,
    ),
    check('pagos_pagador_valido', sql`${t.pagador} is null or char_length(${t.pagador}) between 3 and 150`),
    check('pagos_estado_valido', sql`${t.estado} in ('vigente', 'anulado')`),
    check(
      'pagos_anulacion_completa',
      sql`(${t.estado} = 'anulado') = (${t.fechaDeAnulacion} is not null) and (${t.fechaDeAnulacion} is not null) = (${t.motivoDeAnulacion} is not null)`,
    ),
    check('pagos_entrega_en_otro_dia', sql`${t.fechaDeEntrega} is null or ${t.fechaDeEntrega} <> ${t.fecha}`),
    check(
      'pagos_correccion_completa',
      sql`num_nonnulls(${t.corregidoEn}, ${t.corregidoPor}, ${t.motivoDeCorreccion}) in (0, 3)`,
    ),
  ];
}
