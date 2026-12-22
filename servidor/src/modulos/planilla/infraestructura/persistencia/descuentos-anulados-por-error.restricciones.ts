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
  | 'corregidoEnDescuentoId',
  AnyPgColumn
>;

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
  check(
    'descuentos_error_solo_anulado',
    sql`not ${t.anuladoPorError} or (${t.estado} = 'anulado' and ${t.clase} in ('anticipo', 'deuda_con_el_patrono'))`,
  ),
  check(
    'descuentos_dinero_de_la_caja',
    sql`(${t.anuladoPorError} and ${t.clase} = 'anticipo' and ${t.movimientoId} is null
        and ${t.formaDePago} is distinct from 'efectivo_de_retiro') = (${t.dineroDeLaCaja} is not null)
      and (${t.dineroDeLaCaja} is null or ${t.dineroDeLaCaja} in ('no_salio', 'a_otra_persona'))`,
  ),
  check(
    'descuentos_corregido_a_otra_persona',
    sql`(${t.dineroDeLaCaja} is not distinct from 'a_otra_persona') = (${t.corregidoEnDescuentoId} is not null)
      and ${t.corregidoEnDescuentoId} is distinct from ${t.id}`,
  ),
];
