import { sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { AnotadoDespuesDeUnAjuste } from '../../aplicacion/puertos/puertos-del-control-del-guardado.js';

/**
 * Cada hecho con `corte`, la fecha que se compara con la del conteo, y `mismo_dia`: qué ajustes de la misma fecha
 * también le tocan (`todos` a un depósito deshecho; `sobrante` a una venta o un cobro; `faltante` a una devolución;
 * `ninguno` a un depósito nuevo).
 */
const recibos = sql`
  select c.id, c.fecha, c.fecha as corte, c.creado_en as anotado_en, 'recibo' as tipo, 'sobrante' as mismo_dia,
    coalesce(c.numero_impreso, c.numero::text) as documento, c.monto
  from cuentas_por_cobrar.cobros c
  where c.forma = 'directo' and c.medio = 'efectivo' and c.estado = 'vigente'`;

const ventas = sql`
  select p.id, x.dia, x.dia, p.creado_en, 'venta', 'sobrante', coalesce(v.numero_impreso, v.numero::text), p.monto
  from cuentas_por_cobrar.pagos_de_venta p
  join cuentas_por_cobrar.ventas v on v.id = p.venta_id
  join cuentas_por_cobrar.medios_de_pago m on m.id = p.medio_id
  cross join lateral (select case when p.creado_en = v.creado_en then v.fecha
      else (p.creado_en at time zone 'America/Guatemala')::date end as dia) x
  where p.clase_de_caja = 'directa' and m.es_efectivo and v.fecha_de_anulacion is null
    and not exists (select 1 from cuentas_por_cobrar.cobros c where c.empresa_id = p.empresa_id
      and c.venta_id = p.venta_id and c.forma = 'directo' and c.creado_en = p.creado_en)`;

/**
 * Un depósito corregido dejó igual lo guardado: mismo total y anotado el día en que se revirtió el anterior (con el mes
 * cerrado, hoy). Ahí solo cambió la boleta o la cuenta.
 */
const sinCambio = sql`n.total_de_recibos = x.total_de_recibos and n.fecha = coalesce(x.fecha_de_reversa, x.fecha)`;

/**
 * Un depósito anulado sin reemplazo, uno corregido que cambió lo guardado, y uno anotado con fecha atrasada (el que
 * solo corrigió la boleta de otro cuenta como anotado cuando se anotó aquel).
 */
const depositos = sql`
  select x.id, x.fecha, x.fecha, x.anulado_en, 'deposito_anulado', 'todos', x.referencia, x.total_de_recibos
  from cuentas_por_cobrar.depositos_de_efectivo x
  where x.estado = 'anulado'
    and not exists (select 1 from cuentas_por_cobrar.depositos_de_efectivo n where n.reemplaza_a_id = x.id)
  union all
  select n.id, n.fecha, least(n.fecha, x.fecha), n.creado_en, 'deposito_corregido', 'todos', n.referencia,
    n.total_de_recibos
  from cuentas_por_cobrar.depositos_de_efectivo n
  join cuentas_por_cobrar.depositos_de_efectivo x on x.id = n.reemplaza_a_id
  where not (${sinCambio})
  union all
  select n.id, coalesce(x.fecha, n.fecha), coalesce(x.fecha, n.fecha), coalesce(x.creado_en, n.creado_en), 'deposito',
    'ninguno', n.referencia, n.total_de_recibos
  from cuentas_por_cobrar.depositos_de_efectivo n
  left join cuentas_por_cobrar.depositos_de_efectivo x on x.id = n.reemplaza_a_id and ${sinCambio}
  where n.estado = 'vigente' and (n.reemplaza_a_id is null or x.id is not null)`;

/** Lo devuelto de una venta en efectivo y sin turno saca dinero de lo guardado: explica un faltante del mismo día. */
const devueltas = sql`
  select d.id, d.fecha, d.fecha, d.creado_en, 'devolucion', 'faltante', 'DV-' || d.numero || '-' || d.anio_de_numero,
    d.entregado
  from cuentas_por_cobrar.devoluciones_de_venta d
  join cuentas_por_cobrar.medios_de_pago m on m.id = d.medio_id
  where d.turno_id is null and d.entregado > 0 and m.es_efectivo and d.estado = 'vigente'`;

/** De cada hecho, el ajuste más reciente que le toca; salen los que tienen él o su ajuste en el período. */
const tocadosEntre = (desde: string, hasta: string) => sql`
    with hechos as (${recibos} union all ${ventas} union all ${depositos} union all ${devueltas}),
    tocados as (
      select distinct on (h.id) h.fecha, h.tipo, h.documento, h.monto, h.anotado_en,
        a.fecha as fecha_del_ajuste, a.tipo as tipo_de_ajuste
      from hechos h
      join cuentas_por_cobrar.ajustes_de_conteo a on a.estado = 'vigente' and h.anotado_en > a.creado_en
        and (h.corte < a.fecha or (h.corte = a.fecha and h.mismo_dia in ('todos', a.tipo)))
      order by h.id, (h.tipo = 'deposito_anulado') desc, a.fecha desc, a.creado_en desc
    )
    select fecha::text as fecha, tipo, documento, monto::text as monto,
      fecha_del_ajuste::text as "fechaDelAjuste", tipo_de_ajuste as "tipoDeAjuste"
    from tocados
    where fecha between ${desde}::date and ${hasta}::date
      or fecha_del_ajuste between ${desde}::date and ${hasta}::date
    order by tocados.fecha, anotado_en`;

export async function anotadoDespuesDeUnAjuste({
  desde,
  hasta,
}: {
  desde: string;
  hasta: string;
}): Promise<AnotadoDespuesDeUnAjuste[]> {
  const { rows } = await transaccionEnCurso().execute<Record<string, unknown>>(tocadosEntre(desde, hasta));
  return rows.map(({ monto, ...fila }) => ({
    ...(fila as unknown as AnotadoDespuesDeUnAjuste),
    montoCentavos: aCentavos(String(monto)),
  }));
}
