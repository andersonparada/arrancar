import { sql } from 'drizzle-orm';
import { check, foreignKey, uniqueIndex, type AnyPgColumn } from 'drizzle-orm/pg-core';

type Columnas = Record<
  | 'id'
  | 'empresaId'
  | 'clase'
  | 'estado'
  | 'movimientoId'
  | 'formaDePago'
  | 'anuladoPorError'
  | 'dineroDeLaCaja'
  | 'corregidoEnDescuentoId'
  | 'fechaDeEntregaAnterior'
  | 'valeDeEntregaAnterior'
  | 'fechaDeAnulacion',
  AnyPgColumn
>;

/** La marca de error de registro, la respuesta sobre la caja y el anticipo correcto. */
const reglasDeLaMarca = (t: Columnas) => [
  check(
    'descuentos_error_solo_anulado',
    sql`not ${t.anuladoPorError} or (${t.estado} = 'anulado' and ${t.clase} in ('anticipo', 'deuda_con_el_patrono'))`,
  ),
  check(
    'descuentos_dinero_de_la_caja',
    sql`(${t.anuladoPorError} and ${t.clase} = 'anticipo' and ${t.movimientoId} is null
        and ${t.formaDePago} is distinct from 'efectivo_de_retiro' and ${t.fechaDeEntregaAnterior} is null)
        = (${t.dineroDeLaCaja} is not null)
      and (${t.dineroDeLaCaja} is null or ${t.dineroDeLaCaja} in ('no_salio', 'a_otra_persona'))`,
  ),
  check(
    'descuentos_corregido_a_otra_persona',
    sql`(${t.dineroDeLaCaja} is not distinct from 'a_otra_persona') = (${t.corregidoEnDescuentoId} is not null)
      and ${t.corregidoEnDescuentoId} is distinct from ${t.id}`,
  ),
];

/** El anticipo cargado por Excel como saldo: su fecha de entrega real y el vale. */
const reglasDeLaCargaInicial = (t: Columnas) => [
  check(
    'descuentos_entrega_anterior',
    sql`(${t.fechaDeEntregaAnterior} is null or (${t.clase} = 'anticipo' and ${t.formaDePago} is null))
      and (${t.valeDeEntregaAnterior} is null or (${t.fechaDeEntregaAnterior} is not null
        and char_length(trim(${t.valeDeEntregaAnterior})) between 1 and 60))`,
  ),
];

/**
 * El descuento anulado por error de registro (`docs/modulos/diseno-planilla.md` §37.20): solo anticipos y deudas, la
 * respuesta sobre la caja solo en el anticipo sin Bancos ni retiro y el anticipo correcto solo si salió a otra persona.
 */
export const reglasDeAnulacionPorError = (t: Columnas) => [
  foreignKey({
    name: 'descuentos_corregido_en_fk',
    columns: [t.corregidoEnDescuentoId, t.empresaId],
    foreignColumns: [t.id, t.empresaId],
  }),
  uniqueIndex('descuentos_corregido_en_unico')
    .on(t.corregidoEnDescuentoId)
    .where(sql`${t.corregidoEnDescuentoId} is not null`),
  ...reglasDeLaMarca(t),
  ...reglasDeLaCargaInicial(t),
  check('descuentos_fecha_de_anulacion', sql`(${t.estado} = 'anulado') = (${t.fechaDeAnulacion} is not null)`),
];
