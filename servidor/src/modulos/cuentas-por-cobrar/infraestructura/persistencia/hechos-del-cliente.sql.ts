import { sql, type SQL } from 'drizzle-orm';
import {
  CLASE_DEL_DOCUMENTO,
  CLASE_DEL_RECIBO,
  DIA_DE_ENTRADA,
  ETIQUETA,
  paresEntreClases,
  RECIBO,
} from './pares-entre-clases.sql.js';
import { diaDeBajaDelAjuste, diaDeGuatemala } from './saldos.sql.js';

/**
 * Las partes de la consulta del estado de cuenta: cada una da, por hecho, `llave`, `fecha`, `concepto`, `documento`,
 * `clase`, `monto` (positivo sube la deuda) y `baja` (el día en que se deshizo, o nulo). Cuentan lo mismo que
 * `saldos.sql.ts`, así que la suma hasta una fecha es el saldo a esa fecha.
 *
 * El cliente se filtra siempre en la tabla de arriba (recibo, documento o devolución), que tiene índice por cliente: las
 * de abajo se recorren por la llave hacia ella, que incluye `cliente_id`, así que la condición es la misma.
 */

const BASE = 'coalesce(d.saldo_al_inicio, d.total)';
const BAJA_DE_DOCUMENTO = `case d.estado when 'anulado' then ${diaDeGuatemala('d.anulado_en')} end`;

const documentos = (clienteId: string): SQL => sql`
  select 'd' || d.id as llave, ${sql.raw(DIA_DE_ENTRADA('d'))} as fecha,
    case d.clase when 'cargo' then 'documento' else 'nota' end as concepto,
    ${sql.raw(ETIQUETA('d'))} as documento, ${sql.raw(CLASE_DEL_DOCUMENTO('d'))} as clase,
    case d.clase when 'cargo' then ${sql.raw(BASE)} else -${sql.raw(BASE)} end as monto,
    ${sql.raw(BAJA_DE_DOCUMENTO)} as baja
  from cuentas_por_cobrar.documentos d where d.cliente_id = ${clienteId} and d.origen <> 'cheque_rechazado'
  union all
  select 's' || d.id, d.sustituido_el, 'sustitucion', ${sql.raw(ETIQUETA('d'))},
    ${sql.raw(CLASE_DEL_DOCUMENTO('d'))}, -${sql.raw(BASE)}, null::date
  from cuentas_por_cobrar.documentos d
  where d.cliente_id = ${clienteId} and d.clase = 'cargo' and d.estado = 'sustituido'
    and d.origen <> 'cheque_rechazado'
  union all
  select 'u' || s.id, s.desde, 'sustitucion', ${sql.raw(ETIQUETA('d'))},
    ${sql.raw(CLASE_DEL_DOCUMENTO('d'))}, -${sql.raw(BASE)}, s.hasta
  from cuentas_por_cobrar.sustituciones_anuladas s
  join cuentas_por_cobrar.documentos d on d.id = s.documento_id
  where d.cliente_id = ${clienteId}`;

const BAJA_DEL_COBRO = 'coalesce(c.fecha_de_anulacion, c.fecha_de_rechazo)';

/** `cobro_rechazado` avisa que su baja no es una anulación; quien lee lo separa en «Cobro» y «Cheque rechazado». */
const CONCEPTO_DEL_COBRO = `case when c.forma = 'cuenta_de_apertura' then 'apertura'
  when c.estado = 'rechazado' then 'cobro_rechazado' else 'cobro' end`;

/** La retención baja un cargo: cuenta desde que ese cargo está en la cartera, aunque el recibo sea anterior. */
const INICIO_DE_RETENCION = `greatest(c.fecha, ${DIA_DE_ENTRADA('d')})`;
const BAJA_DE_RETENCION = `greatest(least(c.fecha_de_anulacion, ${diaDeGuatemala('r.actualizado_en')}), ${INICIO_DE_RETENCION})`;

const cobrosYRetenciones = (clienteId: string): SQL => sql`
  select 'c' || c.id, c.fecha, ${sql.raw(CONCEPTO_DEL_COBRO)}, ${sql.raw(RECIBO)}, ${sql.raw(CLASE_DEL_RECIBO)}, -c.monto,
    case when c.estado <> 'vigente' then ${sql.raw(BAJA_DEL_COBRO)} end
  from cuentas_por_cobrar.cobros c where c.cliente_id = ${clienteId} and c.monto > 0
  union all
  select 'r' || r.id, ${sql.raw(INICIO_DE_RETENCION)}, 'retencion', ${sql.raw(RECIBO)}, 'formal', -r.monto,
    case when not r.vigente then ${sql.raw(BAJA_DE_RETENCION)} end
  from cuentas_por_cobrar.retenciones_aplicadas r
  join cuentas_por_cobrar.cobros c on c.id = r.cobro_id
  join cuentas_por_cobrar.documentos d on d.id = r.cargo_id
  where c.cliente_id = ${clienteId}`;

const BAJA = (alias: string) => `case ${alias}.estado when 'anulado' then ${diaDeGuatemala(`${alias}.anulado_en`)} end`;

/**
 * Lo devuelto de un cheque rechazado ya sale aquí; por eso su cargo no sale como documento. Si la devolución se anuló
 * antes de registrar el rechazo (no nació cargo), deja de contar desde el rechazo, como el cheque en la cartera.
 */
const BAJA_DE_DEVOLUCION = `case p.estado when 'anulado' then
  case when c.estado = 'rechazado'
      and not exists (select 1 from cuentas_por_cobrar.documentos g where g.devolucion_de_saldo_id = v.id)
    then least(${diaDeGuatemala('p.anulado_en')}, greatest(c.fecha_de_rechazo, p.fecha))
    else ${diaDeGuatemala('p.anulado_en')} end end`;

const devoluciones = (clienteId: string): SQL => sql`
  select 'v' || v.id, p.fecha, 'devolucion', concat_ws('/', p.numero, nullif(p.anio_de_numero, 0)),
    case when c.id is not null then ${sql.raw(CLASE_DEL_RECIBO)} else ${sql.raw(CLASE_DEL_DOCUMENTO('n'))} end,
    v.monto, ${sql.raw(BAJA_DE_DEVOLUCION)}
  from cuentas_por_cobrar.devoluciones_de_saldo v
  join cuentas_por_cobrar.devoluciones p on p.id = v.devolucion_id
  left join cuentas_por_cobrar.cobros c on c.id = v.cobro_id
  left join cuentas_por_cobrar.documentos n on n.id = v.abono_id
  where p.cliente_id = ${clienteId}`;

/**
 * Un ajuste trasladado a una factura no sale: cuenta el que nació allí, con su misma fecha (§24.8-G) y con la clase del
 * documento donde nació; `paresEntreClases` lo pasa a la de la factura el día en que esta se emite. Su baja es un renglón
 * aparte que nunca sale antes de la fecha del propio ajuste.
 */
const BAJA_DEL_AJUSTE = `case j.estado when 'anulado' then greatest(j.fecha, ${diaDeBajaDelAjuste('j', 'c')}) end`;

const ajustes = (clienteId: string): SQL => sql`
  select 'j' || j.id, j.fecha, 'ajuste', ${sql.raw(ETIQUETA('d'))},
    ${sql.raw(CLASE_DEL_DOCUMENTO('n'))}, -j.monto, ${sql.raw(BAJA_DEL_AJUSTE)}
  from cuentas_por_cobrar.ajustes_de_saldo j
  left join cuentas_por_cobrar.cobros c on c.id = j.cobro_id
  join cuentas_por_cobrar.documentos d on d.id = j.documento_id
  left join cuentas_por_cobrar.ajustes_de_saldo t on t.id = j.trasladado_de_id
  join cuentas_por_cobrar.documentos n
    on n.id = coalesce(t.documento_id, j.documento_id) and n.cliente_id = ${clienteId}
  where d.cliente_id = ${clienteId} and d.clase = 'cargo'
    and not exists (select 1 from cuentas_por_cobrar.ajustes_de_saldo s
      where s.trasladado_de_id = j.id and (s.estado = 'vigente' or j.estado <> 'vigente'))
    and not (j.estado = 'anulado' and j.trasladado_de_id is not null and t.estado = 'vigente')
    and not exists (select 1 from cuentas_por_cobrar.ajustes_de_saldo h
      where h.trasladado_de_id = j.trasladado_de_id and (h.creado_en, h.id) > (j.creado_en, j.id))`;

const castigos = (clienteId: string): SQL => sql`
  select 'k' || k.id, k.fecha, 'castigo', ${sql.raw(ETIQUETA('d'))}, ${sql.raw(CLASE_DEL_DOCUMENTO('d'))}, -k.monto,
    ${sql.raw(BAJA('k'))}
  from cuentas_por_cobrar.castigos k
  join cuentas_por_cobrar.documentos d on d.id = k.cargo_id
  where d.cliente_id = ${clienteId}
  union all
  select 'q' || q.id, q.fecha, 'recuperacion', ${sql.raw(ETIQUETA('d'))}, ${sql.raw(CLASE_DEL_DOCUMENTO('d'))},
    q.monto, ${sql.raw(BAJA('q'))}
  from cuentas_por_cobrar.recuperaciones q
  join cuentas_por_cobrar.castigos k on k.id = q.castigo_id
  join cuentas_por_cobrar.documentos d on d.id = k.cargo_id
  where d.cliente_id = ${clienteId}`;

/** Todos los hechos del cliente con fecha hasta `hasta`. La seguridad por empresa (RLS) limita las filas. */
export const hechosDelClienteSql = (clienteId: string, hasta: string): SQL => sql`
  select llave, fecha::text as fecha, concepto, documento, clase, monto::text as monto, baja::text as baja
  from (${documentos(clienteId)} union all ${cobrosYRetenciones(clienteId)} union all ${devoluciones(clienteId)}
    union all ${ajustes(clienteId)} union all ${castigos(clienteId)} union all ${paresEntreClases(clienteId)}) h
  where h.fecha <= ${hasta}::date`;
