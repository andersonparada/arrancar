import { sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RegistroTardio } from '../../aplicacion/puertos/puertos-de-la-revision-de-directos.js';
import { nombreDe } from './directos-del-rango.consulta.js';
import { medioDeLaBaja } from './dinero-guardado.sql.js';

const numeroDeRecibo = sql`coalesce(c.numero_impreso, c.numero::text)`;

const delRecibo = sql`
  select c.fecha, c.creado_en, 'recibo', ${numeroDeRecibo}, c.monto, c.creado_por from cuentas_por_cobrar.cobros c
    where c.forma = 'directo' and c.medio in ('efectivo', 'cheque')
  union all
  select coalesce(c.fecha_de_anulacion, c.fecha_de_rechazo), coalesce(c.anulado_en, c.rechazado_en),
    'recibo_anulado', ${numeroDeRecibo}, -c.monto, coalesce(c.anulado_por, c.rechazado_por)
    from cuentas_por_cobrar.cobros c
    where c.forma = 'directo' and c.estado <> 'vigente' and ${medioDeLaBaja} in ('efectivo', 'cheque')`;

const delResto = sql`
  select d.fecha, d.creado_en, 'devolucion', d.anio_de_numero || '-' || d.numero, -d.monto, d.creado_por
    from cuentas_por_cobrar.devoluciones d where d.medio = 'efectivo' and d.movimiento_de_caja_id is null
  union all
  select x.fecha, x.creado_en, 'deposito', x.referencia, -x.total_de_recibos, x.creado_por
    from cuentas_por_cobrar.depositos_de_efectivo x
  union all
  select x.fecha_de_reversa, x.anulado_en, 'deposito_anulado', x.referencia, x.total_de_recibos, x.anulado_por
    from cuentas_por_cobrar.depositos_de_efectivo x where x.fecha_de_reversa is not null
  union all
  select s.fecha, s.creado_en, 'salida', concat_ws('-', nullif(s.anio_de_numero, 0), s.numero), -s.efectivo, s.creado_por
    from cuentas_por_cobrar.salidas_de_valores s
  union all
  select s.fecha_de_anulacion, s.anulado_en, 'salida_anulada', concat_ws('-', nullif(s.anio_de_numero, 0), s.numero), s.efectivo,
    s.anulado_por from cuentas_por_cobrar.salidas_de_valores s where s.fecha_de_anulacion is not null
  union all
  select e.fecha, e.creado_en, 'entrada', e.motivo, e.efectivo, e.creado_por
    from cuentas_por_cobrar.entradas_de_valores e
  union all
  select e.fecha_de_anulacion, e.anulado_en, 'entrada_anulada', e.motivo_de_anulacion, -e.efectivo, e.anulado_por
    from cuentas_por_cobrar.entradas_de_valores e where e.fecha_de_anulacion is not null
  union all
  select a.fecha, a.creado_en, a.tipo, a.motivo, case a.tipo when 'faltante' then -a.monto else a.monto end, a.creado_por
    from cuentas_por_cobrar.ajustes_de_conteo a
  union all
  select a.fecha_de_anulacion, a.anulado_en, a.tipo || '_anulado', a.motivo_de_anulacion,
    case a.tipo when 'faltante' then a.monto else -a.monto end, a.anulado_por
    from cuentas_por_cobrar.ajustes_de_conteo a where a.fecha_de_anulacion is not null`;

/** Las ventas sin caja que no tienen recibo: el dinero es del día de la venta si se pagó al registrarla. */
const deLaVenta = sql`
  select case when p.creado_en = v.creado_en then v.fecha
      else (p.creado_en at time zone 'America/Guatemala')::date end,
    p.creado_en, 'venta', coalesce(v.numero_impreso, v.foto_fiscal->>'numeroDeFactura', v.numero::text), p.monto, p.creado_por
  from cuentas_por_cobrar.pagos_de_venta p
  join cuentas_por_cobrar.ventas v on v.id = p.venta_id
  join cuentas_por_cobrar.medios_de_pago m on m.id = p.medio_id
  where p.clase_de_caja = 'directa' and (m.es_efectivo or m.clave_de_sistema = 'cheque')
    and not exists (select 1 from cuentas_por_cobrar.cobros c where c.empresa_id = p.empresa_id
      and c.venta_id = p.venta_id and c.forma = 'directo' and c.creado_en = p.creado_en)`;

/** Lo entregado al devolver sin turno (venta sin caja o caja apagada) que no pasó por una devolución de la cartera (VCJ-14). */
const deLaMercaderiaDevuelta = sql`
  select v.fecha, v.creado_en, 'devolucion', v.anio_de_numero || '-' || v.numero, -v.entregado, v.creado_por
  from cuentas_por_cobrar.devoluciones_de_venta v
  join cuentas_por_cobrar.medios_de_pago m on m.id = v.medio_id
  where v.turno_id is null and v.entregado > 0 and v.devuelto_con is null
    and (m.es_efectivo or m.clave_de_sistema = 'cheque')
    and not exists (select 1 from cuentas_por_cobrar.devoluciones x
      where x.empresa_id = v.empresa_id and x.devolucion_de_venta_id = v.id)
  union all
  select v.fecha_de_anulacion, v.anulado_en, 'devolucion_anulada', v.anio_de_numero || '-' || v.numero, v.entregado,
    v.anulado_por
  from cuentas_por_cobrar.devoluciones_de_venta v
  join cuentas_por_cobrar.medios_de_pago m on m.id = v.medio_id
  where v.turno_id is null and v.entregado > 0 and v.devuelto_con is null and v.fecha_de_anulacion is not null
    and (m.es_efectivo or m.clave_de_sistema = 'cheque')
    and not exists (select 1 from cuentas_por_cobrar.devoluciones x
      where x.empresa_id = v.empresa_id and x.devolucion_de_venta_id = v.id)`;

export async function registradoDespuesDelCorte(corte: string): Promise<RegistroTardio[]> {
  const { rows } = await transaccionEnCurso().execute<Record<string, unknown>>(sql`
    with hechos(fecha, registrado_en, tipo, documento, monto, usuario) as (
      ${delRecibo} union all ${delResto} union all ${deLaVenta} union all ${deLaMercaderiaDevuelta}
    )
    select fecha::text as fecha, (registrado_en at time zone 'America/Guatemala')::date::text as "registradoEl",
      tipo, documento, monto::text as monto, ${nombreDe(sql`hechos.usuario`)} as persona
    from hechos
    where fecha <= ${corte}::date and (registrado_en at time zone 'America/Guatemala')::date > ${corte}::date
    order by hechos.fecha, registrado_en`);
  return rows.map(({ monto, ...fila }) => ({
    ...(fila as unknown as RegistroTardio),
    montoCentavos: aCentavos(String(monto)),
  }));
}
