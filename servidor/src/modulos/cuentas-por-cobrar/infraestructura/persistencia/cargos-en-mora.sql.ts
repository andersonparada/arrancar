import { sql, type SQL } from 'drizzle-orm';

/**
 * Las consultas del interés por mora. Son capital las facturas y los comprobantes de venta en pie: no las notas de
 * débito, las facturas cambiarias (títulos de crédito), los saldos iniciales, lo que nació de una devolución o de un
 * cheque ni los documentos que ya cobran interés. A un trabajador no se le calcula nada.
 */

const CAMBIARIAS = sql.raw("('FCAM', 'FCAP', 'FCCA', 'FCAE', 'FCPE', 'FCRP', 'FCPC')");

const DOCUMENTOS = sql.raw(`cuentas_por_cobrar.documentos d
  left join libro_de_ventas.documentos l on l.id = d.documento_id
  join terceros.clientes c on c.id = d.cliente_id
  join terceros.terceros t on t.id = c.tercero_id`);

const EN_PIE = sql`d.clase = 'cargo' and d.estado = 'vigente' and d.origen in ('libro_de_ventas', 'venta_de_control')
  and d.tipo <> 'factura_cambiaria' and coalesce(l.tipo_dte, '') not in ${CAMBIARIAS}
  and not exists (select 1 from cuentas_por_cobrar.intereses_liquidados i where i.documento_de_interes_id = d.id)`;

const DOCUMENTO = sql.raw("concat_ws('-', d.serie, d.numero)");

const deCliente = (clienteId: string | undefined): SQL => (clienteId ? sql` and d.cliente_id = ${clienteId}` : sql``);

/** El comprobante `v` cobró interés: ni él ni su parte en la factura que lo regulariza generan más. */
const COBRO_INTERES = sql.raw(
  'exists (select 1 from cuentas_por_cobrar.intereses_liquidados x where x.documento_de_interes_id = v.id)',
);

/** Los comprobantes que regularizó el cargo `d`, sin los que cobraban interés: cada uno es una parte del capital. */
const PARTE = sql.raw(`v.id as "origenId", coalesce(v.total, d.total)::text as capital,
  coalesce(v.fecha_emision, d.fecha_emision)::text as emision,
  coalesce(v.vencimiento, d.vencimiento)::text as vencimiento`);

/** Una fila por cada parte de capital de cada cargo (una sola si no reemplazó comprobantes). */
export const cargosDeCapitalSql = (clienteId?: string): SQL => sql`
  select d.id, d.cliente_id as "clienteId", t.nombre_mostrar as "clienteNombre", ${DOCUMENTO} as documento, d.tipo,
    (d.origen = 'venta_de_control') as "deControl", d.total::text as total, ${PARTE}
  from ${DOCUMENTOS}
  left join cuentas_por_cobrar.documentos v on v.sustituido_por_id = d.id
  where ${EN_PIE} and d.vencimiento is not null and d.tipo <> 'nota_de_debito' and not ${COBRO_INTERES}
    and not exists (select 1 from cuentas_por_cobrar.condiciones_de_cliente k
      where k.cliente_id = d.cliente_id and k.es_trabajador)${deCliente(clienteId)}
  order by coalesce(v.vencimiento, d.vencimiento), d.numero, d.id`;

/** Las partes de capital de las facturas de la lista que regularizaron comprobantes. */
export const partesDeFacturasSql = (facturas: SQL): SQL => sql`
  select d.id, d.total::text as total, ${PARTE}
  from cuentas_por_cobrar.documentos d
  join cuentas_por_cobrar.documentos v on v.sustituido_por_id = d.id
  where d.id in (${facturas}) and not ${COBRO_INTERES}`;

/** Ni se ofrece otra vez la factura que regularizó un comprobante que ya cobra interés o que ya se le cobra. */
export const documentosParaLigarSql = (clienteId: string): SQL => sql`
  select d.id, d.cliente_id as "clienteId", ${DOCUMENTO} as documento, d.tipo, d.fecha_emision::text as "fechaEmision",
    d.total::text as total, d.documento_afectado_id as "documentoAfectadoId"
  from ${DOCUMENTOS}
  where ${EN_PIE} and d.cliente_id = ${clienteId}
    and not exists (select 1 from cuentas_por_cobrar.intereses_liquidados i where i.cargo_id = d.id)
    and not exists (select 1 from cuentas_por_cobrar.documentos v
      join cuentas_por_cobrar.intereses_liquidados i on v.id in (i.documento_de_interes_id, i.cargo_id)
      where v.sustituido_por_id = d.id)
  order by d.fecha_emision desc, d.numero desc limit 100`;

/**
 * Lo que bajó el capital de esos cargos. `fecha` nula: nunca fue saldo pendiente (la nota de crédito sobre la factura,
 * la devolución de mercadería y lo retenido); con fecha, desde ese día (cobros, saldo a favor, ajustes y castigos).
 */
export const reduccionesSql = (cargos: SQL): SQL => sql`
  select a.cargo_id as "cargoId", a.fecha::text as fecha, a.monto::text as monto, o.cargo_id as "origenId"
  from cuentas_por_cobrar.aplicaciones_de_cobros a
  left join cuentas_por_cobrar.aplicaciones_de_cobros o on o.id = a.trasladada_de_id
  where a.vigente and a.cargo_id in (${cargos})
  union all
  select a.cargo_id,
    case when n.documento_afectado_id in (a.cargo_id, o.cargo_id) or n.devolucion_de_venta_id is not null then null
      else a.fecha::text end, a.monto::text, o.cargo_id
  from cuentas_por_cobrar.aplicaciones_de_abonos a
  join cuentas_por_cobrar.documentos n on n.id = a.abono_id
  left join cuentas_por_cobrar.aplicaciones_de_abonos o on o.id = a.trasladada_de_id
  where a.vigente and a.cargo_id in (${cargos})
  union all
  select a.cargo_id, null, a.monto::text, null
  from cuentas_por_cobrar.retenciones_aplicadas a where a.vigente and a.cargo_id in (${cargos})
  union all
  select a.documento_id, a.fecha::text, a.monto::text, o.documento_id
  from cuentas_por_cobrar.ajustes_de_saldo a
  left join cuentas_por_cobrar.ajustes_de_saldo o on o.id = a.trasladado_de_id
  where a.estado = 'vigente' and a.documento_id in (${cargos})
  union all
  select a.cargo_id, a.fecha::text, a.monto::text, null
  from cuentas_por_cobrar.castigos a where a.estado = 'vigente' and a.cargo_id in (${cargos})`;

/** Lo cobrado con un documento en pie o condonado; lo de un comprobante reemplazado sigue a la factura. */
export const liquidacionesSql = (cargos: SQL): SQL => sql`
  select coalesce(o.sustituido_por_id, i.cargo_id) as "cargoId", i.tipo,
    coalesce(n.sustituido_por_id, i.documento_de_interes_id) as "documentoDeInteresId", i.importe::text as importe,
    i.hasta::text as hasta, i.creado_en as "registradaEn"
  from cuentas_por_cobrar.intereses_liquidados i
  join cuentas_por_cobrar.documentos o on o.id = i.cargo_id
  left join cuentas_por_cobrar.documentos n on n.id = i.documento_de_interes_id
  where coalesce(n.estado, 'vigente') <> 'anulado' and coalesce(o.sustituido_por_id, i.cargo_id) in (${cargos})`;
