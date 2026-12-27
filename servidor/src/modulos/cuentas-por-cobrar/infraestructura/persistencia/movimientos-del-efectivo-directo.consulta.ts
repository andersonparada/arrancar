import { sql, type SQL } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  ContadoSinCaja,
  DevueltoDelContado,
  DiferenciasAlDepositar,
  MovimientosDelEfectivoDirecto,
} from '../../aplicacion/puertos/puertos-del-efectivo-directo.js';
import { autorizacionDeLaVenta } from './autorizacion-del-cobro.sql.js';
import { saleDeSuRecibo } from './efectivo-por-depositar.sql.js';
import { cobroContabaAl } from './vigencia-al-corte.sql.js';

type Rango = { desde: string; hasta: string };

const diaDeAnulacion = sql`(d.anulado_en at time zone 'America/Guatemala')::date`;

/** La devolución no salió de un recibo que ese día tampoco contaba. */
const cuentaConSuRecibo = (corte: SQL) => sql`(not coalesce(${saleDeSuRecibo}, false) or ${cobroContabaAl(corte)})`;

const devuelto = (condicion: SQL) => sql`(select coalesce(sum(v.monto), 0)::text
  from cuentas_por_cobrar.devoluciones_de_saldo v
  join cuentas_por_cobrar.devoluciones d on d.id = v.devolucion_id
  left join cuentas_por_cobrar.cobros on cuentas_por_cobrar.cobros.id = v.cobro_id
  where d.medio = 'efectivo' and d.movimiento_de_caja_id is null and ${condicion})`;

const depositado = (condicion: SQL) => sql`(select coalesce(sum(r.monto), 0)::text
  from cuentas_por_cobrar.depositos_de_efectivo_recibos r
  join cuentas_por_cobrar.depositos_de_efectivo x on x.id = r.deposito_id
  where ${condicion})`;

export async function movimientosDelRango({ desde, hasta }: Rango): Promise<MovimientosDelEfectivoDirecto> {
  const de = sql`${desde}::date`;
  const a = sql`${hasta}::date`;
  const { rows } = await transaccionEnCurso().execute<Record<string, string>>(sql`
    select
      ${depositado(sql`x.fecha between ${de} and ${a}
        and (x.fecha_de_reversa is null or x.fecha_de_reversa > ${a})`)} as depositado,
      ${depositado(sql`x.fecha < ${de} and x.fecha_de_reversa between ${de} and ${a}`)} as depositos_anulados,
      ${devuelto(sql`d.fecha between ${de} and ${a} and (d.estado = 'vigente' or ${diaDeAnulacion} > ${a})
        and ${cuentaConSuRecibo(a)}`)} as devuelto,
      ${devuelto(sql`d.fecha < ${de} and ${diaDeAnulacion} between ${de} and ${a}
        and ${cuentaConSuRecibo(sql`(${de} - 1)`)}`)} as devoluciones_anuladas`);
  const fila = rows[0]!;
  return {
    depositadoCentavos: aCentavos(fila['depositado']!),
    depositosAnterioresAnuladosCentavos: aCentavos(fila['depositos_anulados']!),
    devueltoCentavos: aCentavos(fila['devuelto']!),
    devolucionesAnterioresAnuladasCentavos: aCentavos(fila['devoluciones_anuladas']!),
  };
}

/** El dinero es del día de la venta si se pagó al registrarla (misma transacción) y, si no, del día del pago. */
const DIA_DEL_DINERO = sql`case when p.creado_en = v.creado_en then v.fecha
  else (p.creado_en at time zone 'America/Guatemala')::date end`;

/**
 * El pago ya está en un recibo directo: el recibo nace en la misma transacción que su pago y nunca llena
 * `pago_de_venta_id`. Se decide por pago y sin mirar su estado, no por venta.
 */
const tieneReciboDirecto = sql`exists (select 1 from cuentas_por_cobrar.cobros c
  where c.empresa_id = p.empresa_id and c.venta_id = p.venta_id and c.forma = 'directo' and c.creado_en = p.creado_en)`;

const AUTORIZACION = autorizacionDeLaVenta(sql.raw('v.id'), sql.raw('p.creado_en'));

export async function contadoSinCaja({ desde, hasta }: Rango): Promise<ContadoSinCaja[]> {
  const { rows } = await transaccionEnCurso().execute<Record<string, unknown>>(sql`
    select (${DIA_DEL_DINERO})::text as fecha, coalesce(v.numero_impreso, v.foto_fiscal->>'numeroDeFactura', v.numero::text) as numero,
      v.nombre_del_cliente as cliente, m.nombre as medio, v.clase, p.monto::text as monto,
      v.fecha_de_anulacion::text as "fechaDeAnulacion", p.recibio_la_devolucion as "recibioLaDevolucion",
      p.referencia_de_devolucion as "referenciaDeDevolucion",
      (select nullif(trim(u.nombres || ' ' || u.apellidos), '') from core.usuarios u
        where u.id = v.vendida_por) as vendedor,
      (select nullif(trim(u.nombres || ' ' || u.apellidos), '') from core.usuarios u
        where u.id = (${AUTORIZACION}->>'autorizadaPor')::uuid) as "autorizadoPor",
      (${AUTORIZACION}->>'autoaprobada')::boolean as autoaprobada
    from cuentas_por_cobrar.pagos_de_venta p
    join cuentas_por_cobrar.ventas v on v.id = p.venta_id
    join cuentas_por_cobrar.medios_de_pago m on m.id = p.medio_id
    where p.clase_de_caja = 'directa'
      and not ${tieneReciboDirecto}
      and ((${DIA_DEL_DINERO}) between ${desde}::date and ${hasta}::date
        or ((${DIA_DEL_DINERO}) < ${desde}::date and v.fecha_de_anulacion between ${desde}::date and ${hasta}::date))
    order by 1, v.anio_de_numero, v.numero`);
  return rows.map(aContado);
}

function aContado({ monto, autorizadoPor, autoaprobada, ...fila }: Record<string, unknown>): ContadoSinCaja {
  const autorizacion = autorizadoPor ? { autorizadoPor, autoaprobada: autoaprobada === true } : null;
  return { ...fila, autorizacion, montoCentavos: aCentavos(String(monto)) } as ContadoSinCaja;
}

/** Lo entregado al devolver las ventas que salen en `contadoSinCaja`; lo que queda a favor no es dinero que salga. */
export async function devueltoDelContado({ desde, hasta }: Rango): Promise<DevueltoDelContado[]> {
  const { rows } = await transaccionEnCurso().execute<Record<string, string | null>>(sql`
    select d.fecha::text as fecha, v.clase, d.entregado::text as monto,
      d.fecha_de_anulacion::text as "fechaDeAnulacion"
    from cuentas_por_cobrar.devoluciones_de_venta d
    join cuentas_por_cobrar.ventas v on v.id = d.venta_id
    where d.clase_de_caja = 'directa' and d.entregado > 0
      and (d.fecha between ${desde}::date and ${hasta}::date
        or d.fecha_de_anulacion between ${desde}::date and ${hasta}::date)
      and exists (select 1 from cuentas_por_cobrar.pagos_de_venta p
        where p.venta_id = v.id and p.clase_de_caja = 'directa' and not ${tieneReciboDirecto})`);
  return rows.map(({ monto, ...fila }) => ({ ...fila, montoCentavos: aCentavos(monto!) }) as DevueltoDelContado);
}

/** El depósito cuenta en su período y su reversa en el suyo, como en el saldo: anular en enero no borra diciembre. */
export async function diferenciasAlDepositar({ desde, hasta }: Rango): Promise<DiferenciasAlDepositar> {
  const { rows } = await transaccionEnCurso().execute<Record<string, string>>(sql`
    with hechos as (
      select diferencia, fecha, 1 as signo from cuentas_por_cobrar.depositos_de_efectivo
      union all
      select diferencia, fecha_de_reversa, -1 from cuentas_por_cobrar.depositos_de_efectivo
        where fecha_de_reversa is not null
    )
    select
      coalesce(sum(signo) filter (where diferencia < 0), 0) as faltan,
      coalesce(sum(signo) filter (where diferencia > 0), 0) as sobran,
      coalesce(-sum(signo * diferencia) filter (where diferencia < 0), 0)::text as faltante,
      coalesce(sum(signo * diferencia) filter (where diferencia > 0), 0)::text as sobrante
    from hechos where fecha between ${desde}::date and ${hasta}::date`);
  const fila = rows[0]!;
  return {
    faltantes: { cantidad: Number(fila['faltan']), centavos: aCentavos(fila['faltante']!) },
    sobrantes: { cantidad: Number(fila['sobran']), centavos: aCentavos(fila['sobrante']!) },
  };
}

export async function veLaCajaDirecta(usuarioId: string): Promise<boolean> {
  const { rows } = await transaccionEnCurso().execute<{ ve: boolean }>(sql`
    select exists (select 1 from cuentas_por_cobrar.accesos_a_cajas a
      join cuentas_por_cobrar.cajas c on c.id = a.caja_id
      where c.clase = 'directa' and a.usuario_id = ${usuarioId}) as ve`);
  return rows[0]!.ve;
}
