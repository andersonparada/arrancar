import { sql, type SQL } from 'drizzle-orm';
import { saleDeSuRecibo } from './efectivo-por-depositar.sql.js';
import { cobroContabaAl } from './vigencia-al-corte.sql.js';

const diaDeAnulacion = sql`(d.anulado_en at time zone 'America/Guatemala')::date`;

/**
 * Con qué medio baja un recibo que se anula: lo que se dijo que se regresó; sin decirlo, con el que entró. No importa el
 * medio de entrada: una transferencia devuelta en efectivo saca efectivo, igual que la venta sin recibo.
 */
export const medioDeLaBaja = sql`case coalesce(c.devuelto_con, 'no_se_cobro')
  when 'efectivo' then 'efectivo' when 'mismo_cheque' then 'cheque' when 'no_se_cobro' then c.medio end`;

const recibos = sql`
  select c.fecha, 'recibo' as concepto, c.medio, c.monto from cuentas_por_cobrar.cobros c
    where c.forma = 'directo' and c.medio in ('efectivo', 'cheque')
  union all
  select coalesce(c.fecha_de_anulacion, c.fecha_de_rechazo), 'recibo_anulado', ${medioDeLaBaja}, -c.monto
    from cuentas_por_cobrar.cobros c
    where c.forma = 'directo' and c.estado <> 'vigente'`;

/**
 * Lo entregado desde un turno (devolución de mercadería) ya lo resta el turno: aquí no se cuenta otra vez. El cheque que
 * devuelve mercadería sin Bancos sale de lo guardado, igual que en Contabilidad («Valores por depositar»); el de un
 * saldo a favor o el que pasa por Bancos, no.
 */
const saleDeLoGuardado = sql`d.movimiento_de_caja_id is null and (d.medio = 'efectivo'
  or (d.medio = 'cheque' and d.devolucion_de_venta_id is not null and d.movimiento_id is null))`;

const devoluciones = sql`
  select d.fecha, 'devolucion', d.medio, -d.monto from cuentas_por_cobrar.devoluciones d
    where ${saleDeLoGuardado}
  union all
  select ${diaDeAnulacion}, 'devolucion_anulada', d.medio, d.monto from cuentas_por_cobrar.devoluciones d
    where ${saleDeLoGuardado} and d.estado <> 'vigente'`;

const depositos = sql`
  select x.fecha, 'deposito', 'efectivo', -x.total_de_recibos from cuentas_por_cobrar.depositos_de_efectivo x
  union all
  select x.fecha_de_reversa, 'deposito_anulado', 'efectivo', x.total_de_recibos
    from cuentas_por_cobrar.depositos_de_efectivo x where x.fecha_de_reversa is not null`;

/** `sinPagoDeCompraId` deja fuera la salida (y su reversa) del pago que se está corrigiendo. */
const salidas = (sinPagoDeCompraId?: string) => {
  const cuenta = sinPagoDeCompraId ? sql`s.pago_de_compra_id is distinct from ${sinPagoDeCompraId}::uuid` : sql`true`;
  return sql`
  select s.fecha, 'salida', 'efectivo', -s.efectivo from cuentas_por_cobrar.salidas_de_valores s where ${cuenta}
  union all
  select s.fecha_de_anulacion, 'salida_anulada', 'efectivo', s.efectivo
    from cuentas_por_cobrar.salidas_de_valores s where s.fecha_de_anulacion is not null and ${cuenta}`;
};

/** Lo que un proveedor devolvió en efectivo de una compra ya pagada. */
const entradas = sql`
  select e.fecha, 'entrada', 'efectivo', e.efectivo from cuentas_por_cobrar.entradas_de_valores e
  union all
  select e.fecha_de_anulacion, 'entrada_anulada', 'efectivo', -e.efectivo
    from cuentas_por_cobrar.entradas_de_valores e where e.fecha_de_anulacion is not null`;

/** Los ajustes de conteo: el faltante baja el saldo; lo demás lo sube. */
const ajustes = sql`
  select a.fecha, a.tipo, 'efectivo', case a.tipo when 'faltante' then -a.monto else a.monto end
    from cuentas_por_cobrar.ajustes_de_conteo a
  union all
  select a.fecha_de_anulacion, a.tipo || '_anulado', 'efectivo', case a.tipo when 'faltante' then a.monto else -a.monto end
    from cuentas_por_cobrar.ajustes_de_conteo a where a.fecha_de_anulacion is not null`;

/**
 * La tabla `renglones(fecha, concepto, medio, monto)` hasta una fecha, con signo. Las ventas sin caja salen de una función
 * `security definer`: quien no ve la caja directa también necesita el saldo completo.
 */
export const renglonesHasta = (
  hasta: string,
  sinPagoDeCompraId?: string,
): SQL => sql`with renglones(fecha, concepto, medio, monto) as (
  select fecha, concepto, medio, monto from (
    ${recibos}
    union all ${devoluciones}
    union all ${depositos}
    union all ${salidas(sinPagoDeCompraId)}
    union all ${entradas}
    union all ${ajustes}
    union all select fecha, concepto, medio, monto
      from cuentas_por_cobrar.ventas_del_dinero_guardado(null, ${hasta}::date)
  ) t(fecha, concepto, medio, monto)
  where t.medio in ('efectivo', 'cheque') and t.fecha <= ${hasta}::date
)`;

/** El efectivo de los recibos directos que a esa fecha seguían sin depositar (texto `numeric`). */
export const recibosPendientesAl = (fecha: string): SQL => sql`
  select coalesce(sum(cuentas_por_cobrar.cobros.monto - coalesce((
    select sum(v.monto) from cuentas_por_cobrar.devoluciones_de_saldo v
    join cuentas_por_cobrar.devoluciones d on d.id = v.devolucion_id
    where v.cobro_id = cuentas_por_cobrar.cobros.id and ${saleDeSuRecibo}
      and d.fecha <= ${fecha}::date and (d.estado = 'vigente' or ${diaDeAnulacion} > ${fecha}::date)
  ), 0)), 0)
  from cuentas_por_cobrar.cobros
  where cuentas_por_cobrar.cobros.forma = 'directo' and ${cobroContabaAl(fecha)}
    and cuentas_por_cobrar.cobros.medio = 'efectivo'
    and not exists (
      select 1 from cuentas_por_cobrar.depositos_de_efectivo_recibos r
      join cuentas_por_cobrar.depositos_de_efectivo x on x.id = r.deposito_id
      where r.cobro_id = cuentas_por_cobrar.cobros.id and x.fecha <= ${fecha}::date
        and (x.fecha_de_reversa is null or x.fecha_de_reversa > ${fecha}::date)
    )`;
