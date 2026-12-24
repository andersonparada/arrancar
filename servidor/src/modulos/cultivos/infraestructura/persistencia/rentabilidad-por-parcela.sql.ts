import { sql } from 'drizzle-orm';
import type { FiltroDeRentabilidad } from '../../aplicacion/puertos/reportes.js';
import { AJUSTE_DEL_CIERRE } from './ajuste-del-cierre.sql.js';
import { ciclosDeRentabilidad } from './ciclos-de-rentabilidad.sql.js';
import { pendienteDeParcela, UNICA_PARCELA } from './cosecha-sin-parcela.sql.js';
import { filasPorParcela, SIN_PARCELA } from './filas-por-parcela.sql.js';
import { ORIGENES_DE_CARGO_SQL, periodoDe } from './lectura-de-reportes.js';
import { CON_LOTES } from './lotes-del-ciclo.sql.js';
import { ventasDeLosLotes } from './ventas-de-los-lotes.sql.js';

/** De qué parcelas salió cada lote: lo cosechado de cada una (sin parcela, la fila lleva la parcela en nulo). */
const PESO_DEL_LOTE = sql`peso_del_lote_p as (
  select rc.lote_id, coalesce(c.parcela_id, un.parcela_id) as parcela_id, sum(rc.cantidad) as cantidad,
         sum(sum(rc.cantidad)) over (partition by rc.lote_id) as total
    from cultivos.renglones_de_cosecha rc
    join cultivos.cosechas c on c.id = rc.cosecha_id
    left join unica_p un on un.ciclo_id = c.ciclo_id, p
   where c.estado = 'vigente' and rc.lote_id is not null and c.fecha <= p.hasta
   group by 1, 2)`;

/** La superficie sembrada de cada parcela y su parte del ciclo: con ella se reparte lo que no trae parcela. */
const SUPERFICIE_DEL_CICLO = sql`area_p as (
  select pc.ciclo_id, pc.parcela_id, pc.area_sembrada_m_2 as m2,
         pc.area_sembrada_m_2 / sum(pc.area_sembrada_m_2) over (partition by pc.ciclo_id) as parte
    from cultivos.parcelas_de_ciclos pc where pc.ciclo_id in (select ciclo_id from ciclos_r))`;

/** Ingreso, costo, ajuste del cierre y deterioro de lo vendido, por lote: los cuatro se reparten igual. */
const CIFRAS_DEL_LOTE = sql`cifras_p as (
  select ciclo_id, lote_id, ingreso, costo, 0::numeric as ajuste, 0::numeric as deterioro from venta_p
  union all select ciclo_id, lote_id, 0, 0, vendido, 0 from ajuste_del_lote_p
  union all select ciclo_id, lote_id, 0, 0, 0, vendido from deterioro_del_lote_p)`;

/** La parte exacta de cada parcela: por la parcela de la cosecha del lote o, si no se sabe, repartida por superficie. */
const PARTE_POR_PARCELA = sql`parte_pp as (
  select v.ciclo_id, coalesce(w.parcela_id, a.parcela_id) as parcela_id,
         sum(v.ingreso * w.cantidad / w.total * coalesce(a.parte, 1)) as ingreso,
         sum(v.costo * w.cantidad / w.total * coalesce(a.parte, 1)) as costo,
         sum(v.ajuste * w.cantidad / w.total * coalesce(a.parte, 1)) as ajuste,
         sum(v.deterioro * w.cantidad / w.total * coalesce(a.parte, 1)) as deterioro,
         bool_or(w.parcela_id is null) as repartido
    from cifras_p v
    join peso_del_lote_p w on w.lote_id = v.lote_id
    left join area_p a on w.parcela_id is null and a.ciclo_id = v.ciclo_id
   group by 1, 2),
total_p as (
  select ciclo_id, round(sum(ingreso) * 100) as ingreso, round(sum(costo) * 100) as costo,
         round(sum(ajuste) * 100) as ajuste, round(sum(deterioro) * 100) as deterioro
    from cifras_p group by 1)`;

/** En centavos y con el resto mayor: la suma por parcela de cada cifra es la de la fila del ciclo, al centavo. */
const VENTA_POR_PARCELA = sql`cifra_entera_pp as (
  select x.ciclo_id, x.parcela_id, x.repartido, n.cifra, floor(n.exacto * 100) as base,
         row_number() over (partition by x.ciclo_id, n.cifra
                            order by n.exacto * 100 - floor(n.exacto * 100) desc, x.parcela_id) as lugar,
         n.total - sum(floor(n.exacto * 100)) over (partition by x.ciclo_id, n.cifra) as faltante
    from parte_pp x join total_p t on t.ciclo_id = x.ciclo_id
    cross join lateral (values ('ingreso', x.ingreso, t.ingreso), ('costo', x.costo, t.costo),
                               ('ajuste', x.ajuste, t.ajuste),
                               ('deterioro', x.deterioro, t.deterioro)) n(cifra, exacto, total)),
venta_pp as (
  select ciclo_id, parcela_id, bool_or(repartido) as repartido,
         sum(monto) filter (where cifra = 'ingreso') as ingreso, sum(monto) filter (where cifra = 'costo') as costo,
         sum(monto) filter (where cifra = 'ajuste') as ajuste,
         sum(monto) filter (where cifra = 'deterioro') as deterioro
    from (select t.*, (base + case when lugar <= faltante then 1 else 0 end) / 100 as monto from cifra_entera_pp t) x
   group by 1, 2)`;

/** Lo cosechado del principal por parcela hasta `hasta` (sin parcela, la fila lleva la parcela en nulo). */
const COSECHA_POR_PARCELA = sql`cosecha_pp as (
  select c.ciclo_id, coalesce(c.parcela_id, un.parcela_id) as parcela_id, sum(rc.cantidad) as cantidad
    from cultivos.renglones_de_cosecha rc
    join cultivos.cosechas c on c.id = rc.cosecha_id
    left join unica_p un on un.ciclo_id = c.ciclo_id, p
   where c.estado = 'vigente' and rc.papel = 'principal' and c.fecha <= p.hasta
     and c.ciclo_id in (select ciclo_id from ciclos_r)
   group by 1, 2)`;

/** El costo acumulado del ciclo: directo a la parcela cuando el origen la trae, el resto sin parcela. */
const COSTO_POR_PARCELA = sql`costo_p as (
  select k.ciclo_id, k.parcela_id, sum(k.monto) as monto
    from cultivos.costos_del_ciclo k, p
   where k.origen in (${ORIGENES_DE_CARGO_SQL}) and k.fecha_del_hecho <= p.hasta
     and k.ciclo_id in (select ciclo_id from lotes_p)
   group by 1, 2)`;

/** El costo sin parcela de cada ciclo, repartido por superficie en centavos con el resto mayor: las partes lo suman. */
const COSTO_REPARTIDO = sql`repartido_partes_p as (
  select a.ciclo_id, a.parcela_id, r.total_c, r.total_c * a.parte as exacto
    from area_p a
    join (select ciclo_id, round(sum(monto) * 100) as total_c from costo_p where parcela_id is null group by 1) r
      on r.ciclo_id = a.ciclo_id),
repartido_p as (
  select ciclo_id, parcela_id, (floor(exacto) + case when lugar <= faltante then 1 else 0 end) / 100 as monto
    from (select t.*, row_number() over (partition by ciclo_id order by exacto - floor(exacto) desc, parcela_id) as lugar,
                 total_c - sum(floor(exacto)) over (partition by ciclo_id) as faltante
            from repartido_partes_p t) x)`;

/**
 * La parte de cada pérdida vigente (con fecha hasta `hasta`) que le toca a cada parcela, por su superficie en la pérdida y
 * con el resto mayor: en centavos, la suma de las partes es el monto de la pérdida. Lo perdido ya salió del ciclo como gasto
 * (NIIF para las Pymes 13.13 (a)) y no queda en el costo de la parcela.
 */
const PARTES_DE_PERDIDA = sql`perdida_partes_p as (
  select pe.id as perdida_id, pe.ciclo_id, pd.parcela_id, pd.superficie_m_2, round(pe.monto * 100) as monto_c,
         pe.monto * 100 * pd.superficie_m_2 / sum(pd.superficie_m_2) over (partition by pe.id) as exacto
    from cultivos.perdidas pe join cultivos.perdidas_de_parcelas pd on pd.perdida_id = pe.id, p
   where pe.estado = 'vigente' and pe.fecha <= p.hasta and pe.ciclo_id in (select ciclo_id from lotes_p)),
perdida_enteras_p as (
  select t.*, floor(exacto) as base,
         row_number() over (partition by perdida_id order by exacto - floor(exacto) desc, parcela_id) as lugar,
         monto_c - sum(floor(exacto)) over (partition by perdida_id) as faltante
    from perdida_partes_p t),
perdida_pp as (
  select ciclo_id, parcela_id, sum(base + case when lugar <= faltante then 1 else 0 end) / 100 as monto,
         sum(superficie_m_2) as superficie
    from perdida_enteras_p group by 1, 2)`;

/** La rentabilidad por parcela de los ciclos con lotes: gestión, con las mismas cifras de lo vendido que la del ciclo. */
export const rentabilidadPorParcela = (filtro: FiltroDeRentabilidad) => sql`
  with ${periodoDe(filtro)}, ${CON_LOTES}, ${ventasDeLosLotes(filtro.tasaDeIva)}, ${AJUSTE_DEL_CIERRE},
  ${ciclosDeRentabilidad(filtro.incluyeTransito)}, ${UNICA_PARCELA},
  ${pendienteDeParcela(sql`c.fecha <= p.hasta`)}, ${PESO_DEL_LOTE}, ${SUPERFICIE_DEL_CICLO}, ${CIFRAS_DEL_LOTE},
  ${PARTE_POR_PARCELA}, ${VENTA_POR_PARCELA}, ${COSECHA_POR_PARCELA}, ${COSTO_POR_PARCELA}, ${COSTO_REPARTIDO},
  ${PARTES_DE_PERDIDA}
  select ciclo, parcela, superficie, ingresos, costo_vendido, ajuste_vendido, deterioro_vendido, margen, con_ajuste,
         costo_directo, costo_repartido, costo_acumulado, perdida_registrada, costo_neto, cosechado, costo_por_unidad,
         marca, con_pendiente, unidades_distintas, con_renta
    from (${filasPorParcela(filtro.unidad.m2PorUnidad)} union all ${SIN_PARCELA}) x
   order by ciclo, orden, parcela`;
