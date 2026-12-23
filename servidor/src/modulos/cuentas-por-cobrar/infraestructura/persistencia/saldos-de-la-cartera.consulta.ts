import { sql } from 'drizzle-orm';

/**
 * Cuánto se cobra y cuánto se debe a los clientes de la empresa, y de cuántos (§3.6 de la cartera: los saldos no se
 * guardan, se calculan). Para apagar la cartera basta saber si hay algo:
 *
 * - **Por cobrar:** cada documento vigente parte de lo que faltaba al inicio (o su total); un cargo y baja con las aplicaciones de
 *   cobros y de abonos, las retenciones, las diferencias menores y los castigos; sube con las recuperaciones.
 * - **A favor:** lo cobrado que no se aplicó ni se devolvió (también los anticipos de pedidos) y los abonos libres.
 *
 * Solo cuentan los saldos positivos; la moneda siempre es el quetzal (`solo_quetzales`).
 */
export const SALDOS_DE_LA_CARTERA = sql`
  with cargos as (
    select d.cliente_id,
      coalesce(d.saldo_al_inicio, d.total)
      - coalesce((select sum(a.monto) from cuentas_por_cobrar.aplicaciones_de_cobros a
                  where a.cargo_id = d.id and a.vigente), 0)
      - coalesce((select sum(a.monto) from cuentas_por_cobrar.aplicaciones_de_abonos a
                  where a.cargo_id = d.id and a.vigente), 0)
      - coalesce((select sum(r.monto) from cuentas_por_cobrar.retenciones_aplicadas r
                  where r.cargo_id = d.id and r.vigente), 0)
      - coalesce((select sum(j.monto) from cuentas_por_cobrar.ajustes_de_saldo j
                  where j.documento_id = d.id and j.causa = 'diferencia_menor' and j.estado = 'vigente'), 0)
      - coalesce((select sum(c.monto) from cuentas_por_cobrar.castigos c
                  where c.cargo_id = d.id and c.estado = 'vigente'), 0)
      + coalesce((select sum(rc.monto) from cuentas_por_cobrar.recuperaciones rc
                  join cuentas_por_cobrar.castigos c on c.id = rc.castigo_id
                  where c.cargo_id = d.id and c.estado = 'vigente' and rc.estado = 'vigente'), 0) as saldo
    from cuentas_por_cobrar.documentos d
    where d.clase = 'cargo' and d.estado = 'vigente'
  ),
  cobros_libres as (
    select c.cliente_id,
      c.monto
      - coalesce((select sum(a.monto) from cuentas_por_cobrar.aplicaciones_de_cobros a
                  where a.cobro_id = c.id and a.vigente), 0)
      - coalesce((select sum(v.monto) from cuentas_por_cobrar.devoluciones_de_saldo v
                  where v.cobro_id = c.id and v.vigente), 0) as saldo
    from cuentas_por_cobrar.cobros c
    where c.estado = 'vigente'
  ),
  abonos_libres as (
    select d.cliente_id,
      coalesce(d.saldo_al_inicio, d.total)
      - coalesce((select sum(a.monto) from cuentas_por_cobrar.aplicaciones_de_abonos a
                  where a.abono_id = d.id and a.vigente), 0)
      - coalesce((select sum(v.monto) from cuentas_por_cobrar.devoluciones_de_saldo v
                  where v.abono_id = d.id and v.vigente), 0)
      - coalesce((select sum(j.monto) from cuentas_por_cobrar.ajustes_de_saldo j
                  where j.documento_id = d.id and j.causa = 'baja_de_abono' and j.estado = 'vigente'), 0) as saldo
    from cuentas_por_cobrar.documentos d
    where d.clase = 'abono' and d.estado = 'vigente'
  ),
  saldos as (
    select cliente_id, saldo as por_cobrar, 0::numeric as a_favor from cargos where saldo > 0
    union all
    select cliente_id, 0, saldo from cobros_libres where saldo > 0
    union all
    select cliente_id, 0, saldo from abonos_libres where saldo > 0
  )
  select count(distinct cliente_id)::int as clientes,
         coalesce(sum(por_cobrar), 0)::text as por_cobrar,
         coalesce(sum(a_favor), 0)::text as a_favor
  from saldos`;
