import { sql } from 'drizzle-orm';
import type { FiltroDeRentabilidad } from '../../aplicacion/puertos/reportes.js';
import { conAjusteEnElPeriodo } from './ajuste-del-cierre.sql.js';

/** Sin cerrar a `hasta` o cerrado dentro del período; lo demás, solo si algo pasó en él. */
const SIN_CERRAR_O_CERRADO_EN_EL_PERIODO = sql`(c.fecha_de_cierre is null or c.fecha_de_cierre >= p.desde)`;

/** Ventas o devoluciones (aunque sumen cero), ajuste del cierre, deterioro o cosecha en el período. */
const CON_MOVIMIENTO_EN_EL_PERIODO = sql`(exists (select 1 from venta_p v where v.ciclo_id = c.id)
  or ${conAjusteEnElPeriodo(sql`c.id`)}
  or exists (select 1 from cultivos.costos_del_ciclo k
              where k.ciclo_id = c.id and k.origen = 'deterioro_del_ciclo' and k.fecha between p.desde and p.hasta)
  or exists (select 1 from cultivos.cosechas h
              where h.ciclo_id = c.id and h.estado = 'vigente' and h.fecha between p.desde and p.hasta))`;

/** Algún lote con cantidad en bodega o en camino a `hasta`: en cantidad, para no esconder un producto sin precio. */
const conProducto = (incluyeTransito: boolean) => sql`exists (
  select 1 from lotes_p lp join existencia_p e on e.lote_id = lp.lote_id
   where lp.ciclo_id = c.id and (e.en_bodegas <> 0 or ${incluyeTransito ? sql`e.en_transito <> 0` : sql`false`}))`;

/**
 * Los ciclos con lotes que salen en la rentabilidad, por ciclo y por parcela (la misma parte para las dos). Requiere
 * `p`, `lotes_p`, `existencia_p` y `venta_p`. El cierre y el ajuste se saben por las tablas de Cultivos, no por los
 * documentos de Inventarios que el usuario quizá no ve.
 */
export const ciclosDeRentabilidad = ({ incluyeTransito, cicloId }: FiltroDeRentabilidad) => sql`ciclos_r as (
  select c.id as ciclo_id from cultivos.ciclos c cross join p
   where c.id in (select ciclo_id from lotes_p)
     ${cicloId === undefined ? sql`` : sql`and c.id = ${cicloId}::uuid`}
     and (${SIN_CERRAR_O_CERRADO_EN_EL_PERIODO} or ${CON_MOVIMIENTO_EN_EL_PERIODO} or ${conProducto(incluyeTransito)}))`;
