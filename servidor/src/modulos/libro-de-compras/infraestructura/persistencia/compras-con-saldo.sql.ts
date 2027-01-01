import { sql, type SQL } from 'drizzle-orm';
import type { CorteDeComprasPagadas } from '../../aplicacion/puertos/puertos-de-pagos.js';

/**
 * El día en que el pago bajó Proveedores: al aclarar, el pago nuevo toma la fecha del movimiento, pero la partida que
 * bajó la deuda sigue siendo la del «No sé todavía» (que nunca es, a su vez, una aclaración).
 */
const fechaEnProveedores = sql`coalesce(
  (select o.fecha from libro_de_compras.pagos_de_documentos o where p.es_aclaracion and o.id = p.corrige_a_id), p.fecha)`;

/**
 * Desde qué día cuenta un documento, como su partida: su emisión o, si es anterior, el inicio de la empresa (`greatest`
 * salta el nulo de la empresa sin fecha).
 */
const fechaDeEfecto = (alias: 'd' | 'n', { fechaDeInicio }: CorteDeComprasPagadas): SQL =>
  sql`greatest(${sql.raw(`${alias}.fecha_emision`)}, ${fechaDeInicio}::date)`;

/** El pago de una factura anterior al inicio, hecho también antes, cuenta en él: así se asienta (LC-DP, caso 15). */
const efectoDelPago = ({ fechaDeInicio }: CorteDeComprasPagadas): SQL =>
  sql`(case when d.fecha_emision < ${fechaDeInicio}::date then greatest(${fechaEnProveedores}, ${fechaDeInicio}::date)
        else ${fechaEnProveedores} end)`;

/** Los pagos y devoluciones vigentes de cada documento, hasta el corte si lo hay. */
function movidos(corte: CorteDeComprasPagadas | null): SQL {
  const hasta = corte === null ? sql`` : sql`and ${efectoDelPago(corte)} <= ${corte.fecha}::date`;
  return sql`
    select count(*) > 0 as con_movimiento,
           coalesce(sum(p.monto) filter (where p.sentido = 'pago'), 0) as entregado,
           coalesce(sum(p.retencion_no_practicada) filter (where p.trato_de_la_retencion = 'absorbida'), 0) as absorbido,
           coalesce(sum(p.monto) filter (where p.sentido = 'devolucion'), 0) as devuelto,
           bool_or(p.sentido = 'pago') as tiene_pago,
           bool_or(p.forma = 'por_aclarar') as por_aclarar,
           bool_or(p.sin_bancarizar) as sin_bancarizar,
           bool_or(p.con_dinero_guardado and not p.con_movimiento_guardado and p.sentido = 'pago') as efectivo_sin_salida,
           max(p.forma) filter (where p.sentido = 'pago') as forma,
           max(p.fecha) filter (where p.sentido = 'pago') as fecha,
           max(p.creado_por::text) filter (where p.sentido = 'pago') as usuario_id
      from libro_de_compras.pagos_de_documentos p
     where p.documento_id = d.id and p.estado = 'vigente' ${hasta}`;
}

/**
 * Si el documento (`alias`) cuenta: sin corte, el vigente; a un corte, también el que se anuló después de él, como en
 * Cuentas por pagar (su partida es de otra fecha o se canceló y Contabilidad la explica).
 */
function cuentaAl(alias: 'd' | 'n', corte: CorteDeComprasPagadas | null): SQL {
  const vigente = sql.raw(`${alias}.estado = 'vigente'`);
  if (corte === null) return vigente;
  const anulado = sql.raw(`(${alias}.anulado_en at time zone 'America/Guatemala')::date`);
  return sql`(${vigente} or ${anulado} > ${corte.fecha}::date)`;
}

/** Lo retenido y lo rebajado por notas de crédito vigentes. */
function rebajas(corte: CorteDeComprasPagadas | null): SQL {
  const hasta = corte === null ? sql`` : sql`and ${fechaDeEfecto('n', corte)} <= ${corte.fecha}::date`;
  return sql`
    select coalesce((select sum(r.monto) from libro_de_compras.retenciones r where r.documento_id = d.id), 0) as retenido,
           coalesce((select sum(n.total) from libro_de_compras.documentos n
                      where n.documento_afectado_id = d.id and n.tipo = 'nota_de_credito' and ${cuentaAl('n', corte)} ${hasta}), 0) as notas`;
}

/**
 * `compras(id, …, saldo)`: cada documento del destino propio que genera deuda (no las notas de crédito ni la factura que
 * respalda recibos). Saldo = neto − notas de crédito − (entregado − retención absorbida) + devoluciones; anulado, el neto
 * y las notas cuentan cero y no se resta la pérdida (LC-DP, ajuste 3 del contador). Positivo se debe; negativo, el
 * proveedor debe. Con corte, lo anulado después de él todavía cuenta y la factura emitida después entra solo por sus pagos hasta esa fecha (pagada antes de la
 * factura). A un corte, cada documento y cada pago cuentan desde su fecha de efecto, la de su partida: la deuda anterior
 * al inicio de la empresa la pone esa partida y no la apertura. RLS limita a la empresa de la transacción.
 */
export function comprasConSaldo(corte: CorteDeComprasPagadas | null = null): SQL {
  // Emitida después del corte pero pagada antes: a la fecha solo cuenta lo entregado (el proveedor debe).
  const posterior = corte === null ? sql`false` : sql`${fechaDeEfecto('d', corte)} > ${corte.fecha}::date`;
  return sql`compras as (
    select d.id, d.proveedor_id, d.tipo, d.serie, d.numero, d.nombre_emisor, d.fecha_emision, d.estado, d.total,
           case when ${posterior} then 0 else d.total - x.retenido end as neto,
           case when ${posterior} then 0 else x.notas end as notas, m.entregado, m.devuelto, m.absorbido,
           coalesce(m.tiene_pago, false) as tiene_pago, coalesce(m.por_aclarar, false) as por_aclarar,
           coalesce(m.sin_bancarizar, false) as sin_bancarizar, m.forma, m.fecha as fecha_de_pago, m.usuario_id,
           coalesce(m.efectivo_sin_salida, false) as efectivo_sin_salida,
           case when ${posterior} then m.devuelto - (m.entregado - m.absorbido)
                when not ${cuentaAl('d', corte)} then m.devuelto - m.entregado
                else d.total - x.retenido - x.notas - (m.entregado - m.absorbido) + m.devuelto end as saldo
      from libro_de_compras.documentos d
     cross join lateral (${rebajas(corte)}) x
     cross join lateral (${movidos(corte)}) m
     where d.destino = 'libro-de-compras' and d.tipo <> 'nota_de_credito' and (not ${posterior} or m.con_movimiento)
       and not exists (select 1 from libro_de_compras.recibos_de_factura f where f.factura_id = d.id))`;
}
