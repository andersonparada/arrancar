import { sql } from 'drizzle-orm';
import { check, index, type AnyPgColumn } from 'drizzle-orm/pg-core';

type ColumnasDeTarjeta = {
  id: AnyPgColumn;
  tipo: AnyPgColumn;
  limiteDeCredito: AnyPgColumn;
  diaDeCorte: AnyPgColumn;
  diasParaPagar: AnyPgColumn;
  ultimos4: AnyPgColumn;
  tarjetaPrincipalId: AnyPgColumn;
};

/** El tipo de cuenta es uno de los tres conocidos y cada dato de la tarjeta está dentro de su rango. */
const checksDeRangos = (t: ColumnasDeTarjeta) => [
  check('cuentas_bancarias_tipo_valido', sql`${t.tipo} in ('monetaria', 'ahorro', 'tarjeta_de_credito')`),
  check('cuentas_bancarias_limite_positivo', sql`${t.limiteDeCredito} is null or ${t.limiteDeCredito} > 0`),
  check('cuentas_bancarias_dia_de_corte_valido', sql`${t.diaDeCorte} is null or ${t.diaDeCorte} between 1 and 31`),
  check(
    'cuentas_bancarias_dias_para_pagar_validos',
    sql`${t.diasParaPagar} is null or ${t.diasParaPagar} between 1 and 60`,
  ),
  check('cuentas_bancarias_ultimos_4_validos', sql`${t.ultimos4} is null or ${t.ultimos4} ~ '^[0-9]{4}$'`),
];

/**
 * Checks e índice de la tarjeta de crédito: solo la tarjeta lleva sus datos y no puede dejar de llevar los últimos 4
 * dígitos. Que la principal sea tarjeta, del mismo emisor y de otra moneda lo cuida el dominio.
 */
export const restriccionesDeTarjeta = (t: ColumnasDeTarjeta) => [
  ...checksDeRangos(t),
  index('cuentas_bancarias_tarjeta_principal_idx')
    .on(t.tarjetaPrincipalId)
    .where(sql`${t.tarjetaPrincipalId} is not null`),
  check(
    'cuentas_bancarias_principal_distinta',
    sql`${t.tarjetaPrincipalId} is null or ${t.tarjetaPrincipalId} <> ${t.id}`,
  ),
  check(
    'cuentas_bancarias_datos_de_tarjeta',
    sql`(${t.tipo} = 'tarjeta_de_credito' or (${t.limiteDeCredito} is null and ${t.diaDeCorte} is null
        and ${t.diasParaPagar} is null and ${t.ultimos4} is null and ${t.tarjetaPrincipalId} is null))
        and (${t.tipo} <> 'tarjeta_de_credito' or ${t.ultimos4} is not null)`,
  ),
];
