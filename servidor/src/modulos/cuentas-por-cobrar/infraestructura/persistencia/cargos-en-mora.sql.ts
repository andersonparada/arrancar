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

/** La fecha de la venta que originó el cargo: la de los comprobantes que reemplazó, si regularizó alguno. */
const EMISION = sql.raw(`coalesce((select min(v.fecha_emision) from cuentas_por_cobrar.documentos v
  where v.sustituido_por_id = d.id), d.fecha_emision)`);

export const cargosDeCapitalSql = (clienteId?: string): SQL => sql`
  select d.id, d.cliente_id as "clienteId", t.nombre_mostrar as "clienteNombre", ${DOCUMENTO} as documento, d.tipo,
    ${EMISION}::text as emision, d.vencimiento::text as vencimiento, d.total::text as capital,
    (d.origen = 'venta_de_control') as "deControl"
  from ${DOCUMENTOS}
  where ${EN_PIE} and d.vencimiento is not null and d.tipo <> 'nota_de_debito'
    and not exists (select 1 from cuentas_por_cobrar.condiciones_de_cliente k
      where k.cliente_id = d.cliente_id and k.es_trabajador)${deCliente(clienteId)}
  order by d.vencimiento, d.numero`;

export const documentosParaLigarSql = (clienteId: string): SQL => sql`
  select d.id, d.cliente_id as "clienteId", ${DOCUMENTO} as documento, d.tipo, d.fecha_emision::text as "fechaEmision",
    d.total::text as total, d.documento_afectado_id as "documentoAfectadoId"
  from ${DOCUMENTOS}
  where ${EN_PIE} and d.cliente_id = ${clienteId}
    and not exists (select 1 from cuentas_por_cobrar.intereses_liquidados i where i.cargo_id = d.id)
  order by d.fecha_emision desc, d.numero desc limit 100`;

/**
 * Lo que bajó el capital de esos cargos. `fecha` nula: nunca fue saldo pendiente (la nota de crédito sobre la factura,
 * la devolución de mercadería y lo retenido); con fecha, desde ese día (cobros, saldo a favor, ajustes y castigos).
 */
export const reduccionesSql = (cargos: SQL): SQL => sql`
  select a.cargo_id as "cargoId", a.fecha::text as fecha, a.monto::text as monto
  from cuentas_por_cobrar.aplicaciones_de_cobros a where a.vigente and a.cargo_id in (${cargos})
  union all
  select a.cargo_id,
    case when n.documento_afectado_id = a.cargo_id or n.devolucion_de_venta_id is not null then null
      else a.fecha::text end, a.monto::text
  from cuentas_por_cobrar.aplicaciones_de_abonos a
  join cuentas_por_cobrar.documentos n on n.id = a.abono_id
  where a.vigente and a.cargo_id in (${cargos})
  union all
  select a.cargo_id, null, a.monto::text
  from cuentas_por_cobrar.retenciones_aplicadas a where a.vigente and a.cargo_id in (${cargos})
  union all
  select a.documento_id, a.fecha::text, a.monto::text
  from cuentas_por_cobrar.ajustes_de_saldo a where a.estado = 'vigente' and a.documento_id in (${cargos})
  union all
  select a.cargo_id, a.fecha::text, a.monto::text
  from cuentas_por_cobrar.castigos a where a.estado = 'vigente' and a.cargo_id in (${cargos})`;

/** Lo cobrado con un documento en pie o condonado; lo de un comprobante reemplazado sigue a la factura. */
export const liquidacionesSql = (cargos: SQL): SQL => sql`
  select coalesce(o.sustituido_por_id, i.cargo_id) as "cargoId", i.tipo,
    i.documento_de_interes_id as "documentoDeInteresId", i.importe::text as importe, i.creado_en as "registradaEn"
  from cuentas_por_cobrar.intereses_liquidados i
  join cuentas_por_cobrar.documentos o on o.id = i.cargo_id
  left join cuentas_por_cobrar.documentos n on n.id = i.documento_de_interes_id
  where coalesce(n.estado, 'vigente') <> 'anulado' and coalesce(o.sustituido_por_id, i.cargo_id) in (${cargos})`;
