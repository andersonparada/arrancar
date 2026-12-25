import { sql } from 'drizzle-orm';
import type { CicloDelReporte, FilaDeReporte } from '../../aplicacion/dto/reporte.dto.js';
import type { FiltroDeRentabilidad, ManoDeObraFueraDelCiclo } from '../../aplicacion/puertos/reportes.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { enVariacionDe } from './en-variacion.sql.js';
import { filasDe, periodoDe } from './lectura-de-reportes.js';
import { CON_LOTES } from './lotes-del-ciclo.sql.js';
import { AJUSTE_DEL_CIERRE, conAjusteEnElPeriodo, esCostoProvisional } from './ajuste-del-cierre.sql.js';
import { rentabilidadPorParcela } from './rentabilidad-por-parcela.sql.js';
import { ciclosDeRentabilidad } from './ciclos-de-rentabilidad.sql.js';
import { ventasDeLosLotes } from './ventas-de-los-lotes.sql.js';

/** Lo que sigue en bodega (y, con el alcance total de bodegas, en camino entre ellas) al precio de referencia. */
const existenciaEstimada = (incluyeTransito: boolean) => sql`estimado_p as (
  select lp.ciclo_id, sum((coalesce(e.en_bodegas, 0) + ${incluyeTransito ? sql`coalesce(e.en_transito, 0)` : sql`0`})
           * lp.valor_de_referencia / nullif(lp.cosechado, 0)) as estimado
    from lotes_p lp left join existencia_p e on e.lote_id = lp.lote_id
   group by 1)`;

const MARCA_DEL_CICLO = sql`concat_ws('; ',
  case when ${esCostoProvisional(sql`c.id`)} then 'Costo provisional' end,
  case when (coalesce(j.vendido, 0) <> 0 or coalesce(q.vendido, 0) <> 0)
        and exists (select 1 from salida_p s, p where s.ciclo_id = c.id and s.fecha_de_salida < p.desde)
       then 'Incluye la diferencia del cierre sobre ventas de períodos anteriores' end)`;

const INGRESOS = sql`coalesce(v.ingresos, 0)`;
const MARGEN = sql`(${INGRESOS} - round(coalesce(v.costo, 0), 2) - coalesce(j.vendido, 0) - coalesce(q.vendido, 0))`;

/** Lo de cada ciclo `c`, ya sumado: ventas, ajuste, deterioro de lo vendido, existencia estimada y deterioro reconocido. */
const CIFRAS_DE_CADA_CICLO = sql`
    left join (select ciclo_id, round(sum(ingreso), 2) as ingresos, sum(costo) as costo from venta_p group by 1) v
      on v.ciclo_id = c.id
    left join (select ciclo_id, sum(vendido) as vendido, sum(otras) as otras from ajuste_del_lote_p group by 1) j
      on j.ciclo_id = c.id
    left join (select ciclo_id, sum(vendido) as vendido, sum(todo_lo_vendido) as todo_lo_vendido
                 from deterioro_del_lote_p group by 1) q on q.ciclo_id = c.id
    left join estimado_p e on e.ciclo_id = c.id
    left join (select k.ciclo_id, -sum(k.monto) as monto from cultivos.costos_del_ciclo k, p
                where k.origen = 'deterioro_del_ciclo' and k.fecha between p.desde and p.hasta group by 1) d on d.ciclo_id = c.id`;

const rentabilidad = (filtro: FiltroDeRentabilidad) => sql`
  with ${periodoDe(filtro)}, ${CON_LOTES}, ${ventasDeLosLotes(filtro.tasaDeIva)}, ${AJUSTE_DEL_CIERRE},
  ${existenciaEstimada(filtro.incluyeTransito)}, ${ciclosDeRentabilidad(filtro)}
  select c.codigo as ciclo, cu.nombre as cultivo, lo.nombre as localidad,
         ${INGRESOS}::numeric(14, 2)::text as ingresos, coalesce(v.costo, 0)::numeric(14, 2)::text as costo_vendido,
         coalesce(j.vendido, 0)::numeric(14, 2)::text as ajuste_vendido, ${MARGEN}::numeric(14, 2)::text as margen,
         round(coalesce(e.estimado, 0), 2)::text as existencia_estimada,
         coalesce(j.otras, 0)::numeric(14, 2)::text as ajuste_otras,
         coalesce(q.vendido, 0)::numeric(14, 2)::text as deterioro_vendido,
         (coalesce(d.monto, 0) - coalesce(q.todo_lo_vendido, 0))::numeric(14, 2)::text as deterioro_otros,
         ${MARCA_DEL_CICLO} as marca,
         case when ${conAjusteEnElPeriodo(sql`c.id`)} then 'si' end as con_ajuste
    from ciclos_r x
    join cultivos.ciclos c on c.id = x.ciclo_id
    join cultivos.cultivos cu on cu.id = c.cultivo_id
    join empresas.localidades lo on lo.id = c.localidad_id
   ${CIFRAS_DE_CADA_CICLO}
   order by c.codigo`;

/** Las siembras que salen en el reporte y tienen mano de obra fuera de su costo (o anulada que sigue en él). */
const manoDeObraEnVariacion = (filtro: FiltroDeRentabilidad) => sql`
  with ${periodoDe(filtro)}, ${CON_LOTES}, ${ventasDeLosLotes(filtro.tasaDeIva)}, ${AJUSTE_DEL_CIERRE},
  ${ciclosDeRentabilidad(filtro)}
  select c.codigo as ciclo, v.monto::text as monto
    from ciclos_r x
    join cultivos.ciclos c on c.id = x.ciclo_id
   cross join lateral (select ${enVariacionDe(sql`c.id`)} as monto) v
   where v.monto <> 0
   order by c.codigo`;

/** Se mira en Inventarios y no en Ventas, cuya seguridad por cajas esconde las ventas a quien no las tiene asignadas. */
const HAY_VENTAS_DE_LOTES = sql`select exists (
  select 1 from inventarios.movimientos m join inventarios.documentos d on d.id = m.documento_id
   where m.vigente and d.estado = 'vigente' and d.clase = 'salida_por_venta'
     and m.lote_id in (select rc.lote_id from cultivos.renglones_de_cosecha rc
                         join cultivos.cosechas c on c.id = rc.cosecha_id where c.estado = 'vigente')) as hay`;

/** La rentabilidad de lo vendido de los lotes del ciclo, por ciclo y por parcela, con la seguridad de bodegas y cajas. */
export class ConsultasDeRentabilidad {
  rentabilidad = (filtro: FiltroDeRentabilidad): Promise<FilaDeReporte[]> => filasDe(rentabilidad(filtro));
  rentabilidadPorParcela = (filtro: FiltroDeRentabilidad): Promise<FilaDeReporte[]> =>
    filasDe(rentabilidadPorParcela(filtro));
  cicloDelReporte = async (cicloId: string): Promise<CicloDelReporte | null> => {
    const consulta = sql`select id, codigo || ' · ' || nombre as nombre from cultivos.ciclos where id = ${cicloId}::uuid`;
    return (await transaccionEnCurso().execute<CicloDelReporte & Record<string, unknown>>(consulta)).rows[0] ?? null;
  };
  manoDeObraEnVariacion = async (filtro: FiltroDeRentabilidad): Promise<ManoDeObraFueraDelCiclo[]> => {
    type Fila = { ciclo: string; monto: string };
    const { rows } = await transaccionEnCurso().execute<Fila>(manoDeObraEnVariacion(filtro));
    return rows.map(({ ciclo, monto }) => ({ ciclo, centavos: aCentavos(monto) }));
  };
  hayVentasDeLotes = async (): Promise<boolean> =>
    (await transaccionEnCurso().execute<{ hay: boolean }>(HAY_VENTAS_DE_LOTES)).rows[0]!.hay;
}
