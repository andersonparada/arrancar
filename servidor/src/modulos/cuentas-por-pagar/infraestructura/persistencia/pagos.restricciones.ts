import { sql } from 'drizzle-orm';
import { check, type AnyPgColumn } from 'drizzle-orm/pg-core';

/** Las columnas de `pagos` que usan estos checks. */
type T = Record<
  | 'numero'
  | 'forma'
  | 'chequeDeAperturaReferidoId'
  | 'monto'
  | 'movimientoId'
  | 'referencia'
  | 'motivo'
  | 'conCargaCerrada'
  | 'retiroId'
  | 'delDineroGuardado'
  | 'claveDeIdempotencia'
  | 'hashDelContenido'
  | 'recibidoPor'
  | 'motivoSinBancarizar',
  AnyPgColumn
>;

/** Reglas de los valores de un pago y de lo que lleva cada forma (movimiento, referencia, motivo y carga). */
export const restriccionesDePago = (t: T) => [
  check('pagos_numero_positivo', sql`${t.numero} > 0`),
  check(
    'pagos_forma_valida',
    sql`${t.forma} in ('cheque', 'nota_de_debito', 'nota_ligada', 'cuenta_de_apertura', 'efectivo', 'cheque_de_apertura', 'tarjeta', 'compensacion')`,
  ),
  check('pagos_monto_positivo', sql`${t.monto} > 0`),
  check(
    'pagos_movimiento_de_su_forma',
    sql`(${t.forma} in ('cuenta_de_apertura', 'efectivo', 'compensacion')) = (${t.movimientoId} is null)`,
  ),
  check(
    'pagos_referencia_de_su_forma',
    sql`${t.referencia} is null or ${t.forma} in ('nota_ligada', 'cuenta_de_apertura', 'efectivo', 'compensacion')`,
  ),
  check(
    'pagos_referencia_valida',
    sql`${t.referencia} is null or (char_length(${t.referencia}) between 1 and 100 and ${t.referencia} = btrim(${t.referencia}))`,
  ),
  check('pagos_motivo_de_apertura', sql`(${t.forma} = 'cuenta_de_apertura') = (${t.motivo} is not null)`),
  check('pagos_motivo_rango', sql`${t.motivo} is null or char_length(${t.motivo}) between 1 and 300`),
  check('pagos_carga_de_apertura', sql`(${t.forma} = 'cuenta_de_apertura') = (${t.conCargaCerrada} is not null)`),
  ...restriccionesDePagoEnEfectivo(t),
  ...restriccionesDeChequeDeApertura(t),
];

/** Lo propio del pago en efectivo: de dónde salió, quien recibió y el motivo de no bancarizar. */
const restriccionesDePagoEnEfectivo = (t: T) => [
  // En efectivo, exactamente uno: el retiro o el dinero guardado; en las demás formas, ninguno.
  check(
    'pagos_retiro_de_su_forma',
    sql`num_nonnulls(${t.retiroId}) + ${t.delDineroGuardado}::int = case when ${t.forma} = 'efectivo' then 1 else 0 end`,
  ),
  check('pagos_idempotencia_completa', sql`(${t.claveDeIdempotencia} is null) = (${t.hashDelContenido} is null)`),
  check('pagos_guardado_con_clave', sql`not ${t.delDineroGuardado} or ${t.claveDeIdempotencia} is not null`),
  check('pagos_recibido_por_de_su_forma', sql`${t.recibidoPor} is null or ${t.forma} = 'efectivo'`),
  check(
    'pagos_recibido_por_valido',
    sql`${t.recibidoPor} is null or (char_length(${t.recibidoPor}) between 1 and 150 and ${t.recibidoPor} = btrim(${t.recibidoPor}))`,
  ),
  check('pagos_motivo_sin_bancarizar_de_su_forma', sql`${t.motivoSinBancarizar} is null or ${t.forma} = 'efectivo'`),
  check(
    'pagos_motivo_sin_bancarizar_rango',
    sql`${t.motivoSinBancarizar} is null or char_length(${t.motivoSinBancarizar}) between 1 and 300`,
  ),
];

/** El cheque de apertura que una cuenta de apertura dice que ya pagó lo mismo es solo informativo. */
const restriccionesDeChequeDeApertura = (t: T) => [
  check(
    'pagos_referido_solo_en_apertura',
    sql`${t.chequeDeAperturaReferidoId} is null or ${t.forma} = 'cuenta_de_apertura'`,
  ),
];
