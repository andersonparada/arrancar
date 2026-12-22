import { sql } from 'drizzle-orm';
import type { FiltroDeRentabilidad } from '../../aplicacion/puertos/reportes.js';
import { AJUSTE_DEL_CIERRE, conAjusteEnElPeriodo, esCostoProvisional } from './ajuste-del-cierre.sql.js';
import { ORIGENES_DE_CARGO_SQL, periodoDe } from './lectura-de-reportes.js';
import { CON_LOTES } from './lotes-del-ciclo.sql.js';
import { ventasDeLosLotes } from './ventas-de-los-lotes.sql.js';

/** De qué parcelas salió cada lote: lo cosechado de cada una (sin parcela, la fila lleva la parcela en nulo). */
const PESO_DEL_LOTE = sql`peso_del_lote_p as (
  select rc.lote_id, c.parcela_id, sum(rc.cantidad) as cantidad,
         sum(sum(rc.cantidad)) over (partition by rc.lote_id) as total
    from cultivos.renglones_de_cosecha rc join cultivos.cosechas c on c.id = rc.cosecha_id, p
   where c.estado = 'vigente' and rc.lote_id is not null and c.fecha <= p.hasta
   group by 1, 2)`;

/** La superficie sembrada de cada parcela y su parte del ciclo: con ella se reparte lo que no trae parcela. */
const SUPERFICIE_DEL_CICLO = sql`area_p as (
  select pc.ciclo_id, pc.parcela_id, pc.area_sembrada_m_2 as m2,
         pc.area_sembrada_m_2 / sum(pc.area_sembrada_m_2) over (partition by pc.ciclo_id) as parte
    from cultivos.parcelas_de_ciclos pc where pc.ciclo_id in (select ciclo_id from lotes_p))`;

/** Lo vendido (ingreso y costo) y el ajuste del cierre sobre lo vendido, por lote: los tres se reparten igual. */
const CIFRAS_DEL_LOTE = sql`cifras_p as (
  select ciclo_id, lote_id, ingreso, costo, 0::numeric as ajuste from venta_p
  union all select ciclo_id, lote_id, 0, 0, vendido from ajuste_del_lote_p)`;

/** La parte exacta de cada parcela: por la parcela de la cosecha del lote o, si no se sabe, repartida por superficie. */
const PARTE_POR_PARCELA = sql`parte_pp as (
  select v.ciclo_id, coalesce(w.parcela_id, a.parcela_id) as parcela_id,
         sum(v.ingreso * w.cantidad / w.total * coalesce(a.parte, 1)) as ingreso,
         sum(v.costo * w.cantidad / w.total * coalesce(a.parte, 1)) as costo,
         sum(v.ajuste * w.cantidad / w.total * coalesce(a.parte, 1)) as ajuste, bool_or(w.parcela_id is null) as repartido
    from cifras_p v
    join peso_del_lote_p w on w.lote_id = v.lote_id
    left join area_p a on w.parcela_id is null and a.ciclo_id = v.ciclo_id
   group by 1, 2),
total_p as (
  select ciclo_id, round(sum(ingreso) * 100) as ingreso, round(sum(costo) * 100) as costo,
         round(sum(ajuste) * 100) as ajuste
    from cifras_p group by 1)`;

/** En centavos y con el resto mayor: la suma por parcela de cada cifra es la de la fila del ciclo, al centavo. */
const VENTA_POR_PARCELA = sql`cifra_entera_pp as (
  select x.ciclo_id, x.parcela_id, x.repartido, n.cifra, floor(n.exacto * 100) as base,
         row_number() over (partition by x.ciclo_id, n.cifra
                            order by n.exacto * 100 - floor(n.exacto * 100) desc, x.parcela_id) as lugar,
         n.total - sum(floor(n.exacto * 100)) over (partition by x.ciclo_id, n.cifra) as faltante
    from parte_pp x join total_p t on t.ciclo_id = x.ciclo_id
    cross join lateral (values ('ingreso', x.ingreso, t.ingreso), ('costo', x.costo, t.costo),
                               ('ajuste', x.ajuste, t.ajuste)) n(cifra, exacto, total)),
venta_pp as (
  select ciclo_id, parcela_id, bool_or(repartido) as repartido,
         sum(monto) filter (where cifra = 'ingreso') as ingreso, sum(monto) filter (where cifra = 'costo') as costo,
         sum(monto) filter (where cifra = 'ajuste') as ajuste
    from (select t.*, (base + case when lugar <= faltante then 1 else 0 end) / 100 as monto from cifra_entera_pp t) x
   group by 1, 2)`;

/** Lo cosechado del principal por parcela hasta `hasta` (sin parcela, la fila lleva la parcela en nulo). */
const COSECHA_POR_PARCELA = sql`cosecha_pp as (
  select c.ciclo_id, c.parcela_id, sum(rc.cantidad) as cantidad
    from cultivos.renglones_de_cosecha rc join cultivos.cosechas c on c.id = rc.cosecha_id, p
   where c.estado = 'vigente' and rc.papel = 'principal' and c.fecha <= p.hasta
     and c.ciclo_id in (select ciclo_id from lotes_p)
   group by 1, 2)`;

/** El costo acumulado del ciclo: directo a la parcela cuando el origen la trae, el resto sin parcela. */
const COSTO_POR_PARCELA = sql`costo_p as (
  select k.ciclo_id, k.parcela_id, sum(k.monto) as monto
    from cultivos.costos_del_ciclo k, p
   where k.origen in (${ORIGENES_DE_CARGO_SQL}) and k.fecha_del_hecho <= p.hasta
     and k.ciclo_id in (select ciclo_id from lotes_p)
   group by 1, 2)`;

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

/** Una parcela sin cosecha propia y sin parte de lo vendido no recibe costo de lo vendido ni margen del período. */
const SIN_COSECHA = sql`(i.ingreso is null and coalesce(co.cantidad, 0) = 0)`;

/** Una cifra de lo vendido: vacía en la parcela sin cosecha, cero si tiene cosecha y no vendió en el período. */
const DE_LA_VENTA = (expresion: string) =>
  sql`case when ${SIN_COSECHA} then null else round(coalesce(${sql.raw(expresion)}, 0), 2)::text end`;

/** Sin cosecha propia y con pérdidas vigentes que cubren toda su superficie: se perdió por completo (como `hayPerdidaTotal`). */
const PERDIDA_TOTAL = sql`(${SIN_COSECHA} and round(coalesce(pp.superficie, 0), 2) >= round(a.m2, 2))`;

/** El costo acumulado menos la pérdida registrada de la parcela: la suma por ciclo es el costo conjunto del cierre. */
const COSTO_NETO = sql`(coalesce(d.monto, 0) + coalesce(r.monto, 0) * a.parte - coalesce(pp.monto, 0))`;

const MARCA_DE_REPARTO = sql`concat_ws('; ',
  case when not ${SIN_COSECHA} and ${esCostoProvisional(sql`a.ciclo_id`)} then 'Costo provisional' end,
  case when i.repartido then 'Ingreso repartido por superficie' end,
  case when coalesce(r.monto, 0) <> 0 then 'Costo repartido por superficie' end,
  case when ${PERDIDA_TOTAL} then 'Pérdida total' when ${SIN_COSECHA} then 'Sin cosecha' end)`;

/** Una fila por parcela del ciclo; las cifras de lo vendido y sus marcas salen de las partes de arriba. */
const DE_CADA_PARCELA = (m2PorUnidad: string) => sql`
  select ci.codigo as ciclo, pa.codigo as parcela, 0 as orden,
         round(a.m2 / ${m2PorUnidad}::numeric, 4)::text as superficie,
         ${DE_LA_VENTA('i.ingreso')} as ingresos, ${DE_LA_VENTA('i.costo')} as costo_vendido,
         ${DE_LA_VENTA('i.ajuste')} as ajuste_vendido, ${DE_LA_VENTA('i.ingreso - i.costo - i.ajuste')} as margen, round(coalesce(d.monto, 0), 2)::text as costo_directo,
         round(coalesce(r.monto, 0) * a.parte, 2)::text as costo_repartido,
         round(coalesce(d.monto, 0) + coalesce(r.monto, 0) * a.parte, 2)::text as costo_acumulado,
         round(coalesce(pp.monto, 0), 2)::text as perdida_registrada, round(${COSTO_NETO}, 2)::text as costo_neto,
         round(coalesce(co.cantidad, 0), 4)::text as cosechado,
         round(${COSTO_NETO} / nullif(co.cantidad, 0), 2)::text as costo_por_unidad,
         ${MARCA_DE_REPARTO} as marca, case when ${conAjusteEnElPeriodo(sql`a.ciclo_id`)} then 'si' end as con_ajuste
    from area_p a
    join cultivos.ciclos ci on ci.id = a.ciclo_id
    join parcelas.parcelas pa on pa.id = a.parcela_id
    left join venta_pp i on i.ciclo_id = a.ciclo_id and i.parcela_id = a.parcela_id
    left join cosecha_pp co on co.ciclo_id = a.ciclo_id and co.parcela_id = a.parcela_id
    left join costo_p d on d.ciclo_id = a.ciclo_id and d.parcela_id = a.parcela_id
    left join perdida_pp pp on pp.ciclo_id = a.ciclo_id and pp.parcela_id = a.parcela_id
    left join (select ciclo_id, sum(monto) as monto from costo_p where parcela_id is null group by 1) r
      on r.ciclo_id = a.ciclo_id`;

/** Lo cosechado sin decir de qué parcela salió: va en «Sin parcela» y no se reparte. */
const SIN_PARCELA = sql`
  select ci.codigo, 'Sin parcela', 1, null, null, null, null, null, null, null, null, null, null,
         round(co.cantidad, 4)::text, null, 'Lo cosechado sin parcela no se reparte', null
    from cosecha_pp co join cultivos.ciclos ci on ci.id = co.ciclo_id where co.parcela_id is null`;

/** La rentabilidad por parcela de los ciclos con lotes: gestión, con las mismas cifras de lo vendido que la del ciclo. */
export const rentabilidadPorParcela = (filtro: FiltroDeRentabilidad) => sql`
  with ${periodoDe(filtro)}, ${CON_LOTES}, ${ventasDeLosLotes(filtro.tasaDeIva)}, ${AJUSTE_DEL_CIERRE},
  ${PESO_DEL_LOTE}, ${SUPERFICIE_DEL_CICLO}, ${CIFRAS_DEL_LOTE}, ${PARTE_POR_PARCELA}, ${VENTA_POR_PARCELA}, ${COSECHA_POR_PARCELA}, ${COSTO_POR_PARCELA},
  ${PARTES_DE_PERDIDA}
  select ciclo, parcela, superficie, ingresos, costo_vendido, ajuste_vendido, margen, con_ajuste, costo_directo, costo_repartido, costo_acumulado,
         perdida_registrada, costo_neto, cosechado, costo_por_unidad, marca
    from (${DE_CADA_PARCELA(filtro.unidad.m2PorUnidad)} union all ${SIN_PARCELA}) x
   order by ciclo, orden, parcela`;
