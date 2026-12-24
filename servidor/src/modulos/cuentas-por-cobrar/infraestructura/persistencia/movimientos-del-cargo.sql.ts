import { sql, type SQL } from 'drizzle-orm';

/**
 * Lo vigente que cuelga de un cargo, con el nombre con que se busca para anularlo. Un recibo de una caja que la persona
 * no ve sale como «un recibo». La seguridad por empresa (RLS) limita las filas.
 */
export const movimientosDelCargoSql = (cargoId: string): SQL => sql`
  select distinct coalesce('recibo ' || c.numero_impreso, 'un recibo') as movimiento
  from cuentas_por_cobrar.aplicaciones_de_cobros a
  left join cuentas_por_cobrar.cobros c on c.id = a.cobro_id
  where a.cargo_id = ${cargoId} and a.vigente
  union
  select 'nota ' || concat_ws('-', n.serie, n.numero) from cuentas_por_cobrar.aplicaciones_de_abonos a
  join cuentas_por_cobrar.documentos n on n.id = a.abono_id
  where a.cargo_id = ${cargoId} and a.vigente
  union
  select 'castigo ' || concat_ws('/', k.numero, nullif(k.anio_de_numero, 0)) from cuentas_por_cobrar.castigos k
  where k.cargo_id = ${cargoId} and k.estado = 'vigente'
  union
  select 'una diferencia menor perdonada' from cuentas_por_cobrar.ajustes_de_saldo j
  where j.documento_id = ${cargoId} and j.estado = 'vigente'
  order by 1`;
