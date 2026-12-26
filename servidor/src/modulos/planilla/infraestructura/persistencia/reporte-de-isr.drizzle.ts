import { sql, type SQL } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { FilaDeReporte, FiltroDeReporte } from '../../aplicacion/dto/reporte.dto.js';
import type { CriterioDelMesDelIsr, LecturaDelIsr } from '../../aplicacion/puertos/puertos-de-reportes.js';
import { PLANILLA_CERRADA, RECIBOS_Y_PLANILLAS, leerFilas, veLaEmpresaEntera } from './reportes.sql.js';

/**
 * Las líneas de ISR de los recibos que el usuario ve y la fecha en que cuenta cada una, con la **misma regla** que
 * `planilla.isr_retenido_del_mes` (la función `fecha_de_retencion_del_isr`, migración 0049): con el criterio `pago`, la fecha
 * de entrega del pago vigente del recibo (la `fecha` del pago si se entregó ese día; sin pago vigente todavía no cuenta) o, si es `sin_pago`, la mayor entre la fecha de pago de la
 * planilla y la de su aprobación; con `devengo`, la del devengo.
 */
const lineasDeIsr = (criterio: CriterioDelMesDelIsr): SQL => sql`
  select r.id as recibo, l.monto,
    planilla.fecha_de_retencion_del_isr(${criterio}::text, r.estado_de_pago, pl.fecha_de_devengo, pl.fecha_de_pago,
      pl.aprobada_en, pago.fecha) as fecha
  from ${RECIBOS_Y_PLANILLAS} join planilla.lineas_de_recibo l on l.recibo_id = r.id and l.naturaleza = 'isr'
  left join lateral (
    select coalesce(g.fecha_de_entrega, g.fecha) as fecha from planilla.pagos_de_recibos pr
    join planilla.pagos g on g.id = pr.pago_id and g.estado = 'vigente'
    where pr.recibo_id = r.id and pr.vigente limit 1
  ) pago on true
  where l.monto <> 0 and r.vigente and ${PLANILLA_CERRADA}`;

/**
 * Cada mes del período: lo retenido (líneas mayores que 0), las devoluciones o ajustes (menores que 0, LAT art. 79) que el
 * usuario ve, lo de toda la empresa (la función de PL-10) y lo pagado a la SAT.
 */
async function mesesDelIsr({ desde, hasta }: FiltroDeReporte, criterio: CriterioDelMesDelIsr) {
  return leerFilas(sql`
    with lineas as (${lineasDeIsr(criterio)})
    select m.mes::date::text as mes, x.recibos, x.retenido, x.devoluciones,
      planilla.isr_retenido_del_mes(m.mes::date, ${criterio}::text) as de_la_empresa,
      (select sum(pi.monto) from planilla.pagos_de_isr_retenido pi where pi.mes = m.mes::date and pi.estado = 'vigente') as pagado,
      (select max(pi.fecha)::text from planilla.pagos_de_isr_retenido pi where pi.mes = m.mes::date and pi.estado = 'vigente') as fecha_de_pago
    from generate_series(date_trunc('month', ${desde}::date), ${hasta}::date, interval '1 month') as m(mes)
    cross join lateral (
      select count(distinct l.recibo)::int as recibos,
        coalesce(sum(l.monto) filter (where l.monto > 0), 0) as retenido,
        coalesce(sum(l.monto) filter (where l.monto < 0), 0) as devoluciones
      from lineas l where l.fecha >= m.mes and l.fecha < m.mes + interval '1 month'
    ) x
    order by m.mes`);
}

/** Los recibos aprobados con ISR que todavía no tienen pago vigente: con `pago` se verán en el mes en que se paguen. */
async function recibosSinPagar({ hasta }: FiltroDeReporte): Promise<{ recibos: number; monto: string }> {
  const [fila] = await leerFilas(sql`
    select count(distinct r.id)::int as recibos, coalesce(sum(l.monto), 0) as monto
    from ${RECIBOS_Y_PLANILLAS} join planilla.lineas_de_recibo l on l.recibo_id = r.id and l.naturaleza = 'isr'
    where l.monto > 0 and r.vigente and ${PLANILLA_CERRADA} and r.estado_de_pago <> 'sin_pago'
      and pl.fecha_de_devengo < date_trunc('month', ${hasta}::date) + interval '1 month'
      and not exists (select 1 from planilla.pagos_de_recibos pr
        join planilla.pagos g on g.id = pr.pago_id and g.estado = 'vigente' where pr.recibo_id = r.id and pr.vigente)`);
  return { recibos: Number(fila?.['recibos'] ?? 0), monto: String(fila?.['monto'] ?? '0.00') };
}

/**
 * El ISR retenido por mes con el criterio de `planilla.isr.mes_de_retencion`, el mismo que usa la declaración. Es parcial
 * por el alcance del usuario (no ve la empresa entera), no por comparar cifras; si quien ve la empresa entera obtiene una
 * suma distinta de la función de PL-10, lo avisa como descuadre sin ocultar nada.
 */
export async function isrRetenidoPorMes(
  filtro: FiltroDeReporte,
  criterio: CriterioDelMesDelIsr,
): Promise<LecturaDelIsr> {
  const meses = await mesesDelIsr(filtro, criterio);
  const parcial = !(await veLaEmpresaEntera());
  const neto = (mes: FilaDeReporte) => aCentavos(String(mes['retenido'])) + aCentavos(String(mes['devoluciones']));
  const descuadre = !parcial && meses.some((mes) => neto(mes) !== aCentavos(String(mes['deLaEmpresa'])));
  const visibles = meses.filter((mes) => Number(mes['recibos']) > 0);
  const sinPagar = criterio === 'pago' ? await recibosSinPagar(filtro) : { recibos: 0, monto: '0.00' };
  return { meses: visibles, parcial, descuadre, sinPagar };
}
