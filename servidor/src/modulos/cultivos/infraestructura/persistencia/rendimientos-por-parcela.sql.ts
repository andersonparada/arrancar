import { sql } from 'drizzle-orm';
import type { FiltroConSuperficie } from '../../aplicacion/puertos/reportes.js';
import { CON_PENDIENTE, marcaDePendiente, pendienteDeParcela, UNICA_PARCELA } from './cosecha-sin-parcela.sql.js';
import { periodoDe } from './lectura-de-reportes.js';
import { unidadDeCosechaDe } from './unidad-de-cosecha.sql.js';

const DEL_PERIODO = sql`c.fecha between p.desde and p.hasta`;

/** Lo cosechado por parcela y las filas: las parcelas de cada ciclo con cosecha y lo que no dice de cuál salió. */
const COSECHAS_Y_FILAS = sql`cosecha_p as (
    select c.ciclo_id, coalesce(c.parcela_id, un.parcela_id) as parcela_id, sum(rc.cantidad) as cantidad
      from cultivos.renglones_de_cosecha rc
      join cultivos.cosechas c on c.id = rc.cosecha_id
      left join unica_p un on un.ciclo_id = c.ciclo_id, p
     where c.estado = 'vigente' and rc.papel = 'principal' and ${DEL_PERIODO}
     group by 1, 2),
  filas_p as (
    select ciclo_id, parcela_id from cosecha_p
    union
    select pc.ciclo_id, pc.parcela_id from cultivos.parcelas_de_ciclos pc where pc.ciclo_id in (select ciclo_id from cosecha_p))`;

/**
 * Lo cosechado de cada parcela del ciclo; lo que se cosechó sin decir de qué parcela sale en «Sin parcela», sin repartir,
 * y mientras lo haya el rendimiento de todas las parcelas del ciclo queda vacío y marcado.
 */
export const rendimientosPorParcela = (filtro: FiltroConSuperficie) => sql`
  with ${periodoDe(filtro)}, ${UNICA_PARCELA}, ${pendienteDeParcela(DEL_PERIODO)},
  ${COSECHAS_Y_FILAS}
  select ci.codigo as ciclo, coalesce(pa.codigo, 'Sin parcela') as parcela,
         round(pc.area_sembrada_m_2 / ${filtro.unidad.m2PorUnidad}::numeric, 4)::text as superficie,
         round(pc.area_sembrada_m_2 / 10000, 4)::text as hectareas, round(coalesce(co.cantidad, 0), 4)::text as cosechado,
         ${unidadDeCosechaDe('ci')} as unidad_de_cosecha,
         case when not ${CON_PENDIENTE} then
           round(coalesce(co.cantidad, 0) / nullif(pc.area_sembrada_m_2 / ${filtro.unidad.m2PorUnidad}::numeric, 0), 2)::text
         end as rendimiento,
         case when x.parcela_id is not null and ${CON_PENDIENTE} then ${marcaDePendiente(sql`co.cantidad`)} end as marca,
         case when ${CON_PENDIENTE} then 'si' end as con_pendiente
    from filas_p x
    join cultivos.ciclos ci on ci.id = x.ciclo_id
    left join cosecha_p co on co.ciclo_id = x.ciclo_id and co.parcela_id is not distinct from x.parcela_id
    left join cultivos.parcelas_de_ciclos pc on pc.ciclo_id = x.ciclo_id and pc.parcela_id = x.parcela_id
    left join parcelas.parcelas pa on pa.id = x.parcela_id
    left join pendiente_p sp on sp.ciclo_id = x.ciclo_id
   order by ci.codigo, x.parcela_id is null, pa.codigo`;
