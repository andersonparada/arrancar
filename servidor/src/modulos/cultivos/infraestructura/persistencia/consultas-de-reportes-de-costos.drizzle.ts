import { sql } from 'drizzle-orm';
import type { FilaDeReporte, FiltroDeReporte } from '../../aplicacion/dto/reporte.dto.js';
import type { FiltroConSuperficie } from '../../aplicacion/puertos/reportes.js';
import { filasDe, ORIGENES_DE_CARGO_SQL, periodoDe } from './lectura-de-reportes.js';
import { unidadDeCosechaDe } from './unidad-de-cosecha.sql.js';

/** Los ciclos con algún costo en el período; todo lo demás se mide hasta el final del período. */
const CICLOS_DEL_PERIODO = sql`ciclos_p as (
  select c.id, c.codigo, cu.nombre as cultivo
    from cultivos.ciclos c join cultivos.cultivos cu on cu.id = c.cultivo_id
   where c.estado <> 'anulado' and exists (
     select 1 from cultivos.costos_del_ciclo k, p
      where k.ciclo_id = c.id and k.fecha_del_hecho between p.desde and p.hasta))`;

const REAL_POR_RUBRO = sql`real_p as (
  select k.ciclo_id, k.rubro_id, sum(k.monto) as monto
    from cultivos.costos_del_ciclo k, p
   where k.origen in (${ORIGENES_DE_CARGO_SQL}) and k.fecha_del_hecho <= p.hasta
     and k.ciclo_id in (select id from ciclos_p)
   group by 1, 2)`;

const PRESUPUESTO_POR_RUBRO = sql`presupuesto_p as (
  select r.ciclo_id, r.rubro_id, sum(r.monto) as monto
    from cultivos.renglones_de_presupuesto r
   where r.ciclo_id in (select id from ciclos_p)
   group by 1, 2)`;

const SUPERFICIE_Y_COSECHA = sql`area_p as (
  select pc.ciclo_id, sum(pc.area_sembrada_m_2) as m2
    from cultivos.parcelas_de_ciclos pc
   where pc.ciclo_id in (select id from ciclos_p)
   group by 1),
cosecha_p as (
  select c.ciclo_id, sum(rc.cantidad) as cantidad
    from cultivos.renglones_de_cosecha rc join cultivos.cosechas c on c.id = rc.cosecha_id, p
   where c.estado = 'vigente' and rc.papel = 'principal' and c.fecha <= p.hasta
     and c.ciclo_id in (select id from ciclos_p)
   group by 1)`;

/**
 * Lo que «Deterioro posible» (§3.6) necesita de cada ciclo: lo gastado, el presupuesto (total y de los meses posteriores)
 * y el valor neto de lo que se espera cosechar (producción esperada × precio de referencia del principal del destino del ciclo, o el que no tiene destino × (1 − costos
 * de venta)); nulo sin producción esperada o sin precio. La fórmula está en el dominio (`deterioroPosible`).
 */
const BASE_DEL_DETERIORO = sql`deterioro_p as (
  select ci.id as ciclo_id, re.monto::numeric(14, 2)::text as gastado, tp.total::numeric(14, 2)::text as presupuesto_total,
         tp.posterior::numeric(14, 2)::text as presupuesto_posterior,
         round(ci.produccion_esperada * pp.precio * (1 - coalesce(pp.costos, 0) / 100), 2)::text as valor_neto
    from cultivos.ciclos ci cross join p
    left join lateral (select coalesce(sum(k.monto), 0) as monto from cultivos.costos_del_ciclo k
                        where k.ciclo_id = ci.id and k.origen in (${ORIGENES_DE_CARGO_SQL})
                          and k.fecha_del_hecho <= p.hasta) re on true
    left join lateral (select coalesce(sum(r.monto), 0) as total,
                              coalesce(sum(r.monto) filter (where r.mes > p.hasta), 0) as posterior
                         from cultivos.renglones_de_presupuesto r where r.ciclo_id = ci.id) tp on true
    left join lateral (select x.precio_de_referencia as precio, x.costos_de_venta_estimados as costos
                         from cultivos.productos_de_cultivo x
                        where x.cultivo_id = ci.cultivo_id and x.papel = 'principal'
                          and (x.destino_id = ci.destino_id or x.destino_id is null)
                        order by (x.destino_id is null) limit 1) pp on true
   where ci.estado <> 'anulado')`;

const hojaPorRubro = (filtro: FiltroDeReporte) => sql`
  with ${periodoDe(filtro)}, ${CICLOS_DEL_PERIODO}, ${REAL_POR_RUBRO}, ${PRESUPUESTO_POR_RUBRO}
  select c.codigo as ciclo, c.cultivo, ru.nombre as rubro,
         coalesce(pr.monto, 0)::numeric(14, 2)::text as presupuesto, coalesce(re.monto, 0)::numeric(14, 2)::text as real,
         (coalesce(re.monto, 0) - coalesce(pr.monto, 0))::numeric(14, 2)::text as diferencia
    from (select ciclo_id, rubro_id from real_p union select ciclo_id, rubro_id from presupuesto_p) x
    join ciclos_p c on c.id = x.ciclo_id
    join cultivos.rubros ru on ru.id = x.rubro_id
    left join real_p re on re.ciclo_id = x.ciclo_id and re.rubro_id = x.rubro_id
    left join presupuesto_p pr on pr.ciclo_id = x.ciclo_id and pr.rubro_id = x.rubro_id
   order by c.codigo, ru.nombre`;

const produccionPorCiclo = (filtro: FiltroConSuperficie) => sql`
  with ${periodoDe(filtro)}, ${CICLOS_DEL_PERIODO}, ${REAL_POR_RUBRO}, ${SUPERFICIE_Y_COSECHA}, ${BASE_DEL_DETERIORO}
  select c.codigo as ciclo, c.cultivo, round(coalesce(a.m2, 0) / ${filtro.unidad.m2PorUnidad}::numeric, 4)::text as superficie,
         round(coalesce(a.m2, 0) / 10000, 4)::text as hectareas, round(coalesce(co.cantidad, 0), 4)::text as cosechado,
         ${unidadDeCosechaDe('c')} as unidad_de_cosecha,
         round(co.cantidad / nullif(a.m2 / ${filtro.unidad.m2PorUnidad}::numeric, 0), 2)::text as rendimiento,
         round(coalesce(re.monto, 0), 2)::numeric(14, 2)::text as costo_real,
         round(re.monto / nullif(a.m2 / ${filtro.unidad.m2PorUnidad}::numeric, 0), 2)::text as costo_por_superficie,
         round(re.monto / nullif(co.cantidad, 0), 2)::text as costo_por_unidad,
         d.gastado, d.presupuesto_total, d.presupuesto_posterior, d.valor_neto
    from ciclos_p c
    left join area_p a on a.ciclo_id = c.id left join cosecha_p co on co.ciclo_id = c.id
    left join (select ciclo_id, sum(monto) as monto from real_p group by 1) re on re.ciclo_id = c.id
    left join deterioro_p d on d.ciclo_id = c.id
   order by c.codigo`;

const MOVIMIENTOS_DEL_AUXILIAR = sql`mov as (
  select cu.nombre as cultivo, ci.clase, k.origen, k.fecha, k.monto, p.desde
    from cultivos.costos_del_ciclo k
    join cultivos.ciclos ci on ci.id = k.ciclo_id
    join cultivos.cultivos cu on cu.id = ci.cultivo_id, p
   where k.fecha <= p.hasta)`;

/** Una columna del movimiento: lo que entró en el período con los orígenes dados. */
const delPeriodo = (origenes: ReturnType<typeof sql>) =>
  sql`coalesce(sum(monto) filter (where fecha >= desde and origen in (${origenes})), 0)::numeric(14, 2)::text`;

const movimientoDeActivos = (filtro: FiltroDeReporte) => sql`
  with ${periodoDe(filtro)}, ${MOVIMIENTOS_DEL_AUXILIAR}
  select cultivo, clase, coalesce(sum(monto) filter (where fecha < desde), 0)::numeric(14, 2)::text as saldo_inicial,
         ${delPeriodo(ORIGENES_DE_CARGO_SQL)} as cargos, ${delPeriodo(sql`'cosecha'`)} as cosechas,
         ${delPeriodo(sql`'perdida'`)} as perdidas, ${delPeriodo(sql`'traslado_a_activo'`)} as traslados_a_activos,
         ${delPeriodo(sql`'liquidacion', 'deterioro_del_ciclo'`)} as otros, coalesce(sum(monto), 0)::numeric(14, 2)::text as saldo_final
    from mov group by cultivo, clase order by cultivo, clase`;

const cultivosEnProceso = (filtro: FiltroConSuperficie) => sql`
  with ${periodoDe(filtro)}, ${BASE_DEL_DETERIORO}
  select c.codigo as ciclo, cu.nombre as cultivo, l.nombre as localidad, c.estado,
         (select count(*) from cultivos.parcelas_de_ciclos pc where pc.ciclo_id = c.id)::text as parcelas,
         (select round(coalesce(sum(pc.area_sembrada_m_2), 0) / ${filtro.unidad.m2PorUnidad}::numeric, 4)
            from cultivos.parcelas_de_ciclos pc where pc.ciclo_id = c.id)::text as superficie,
         (select round(coalesce(sum(pc.area_sembrada_m_2), 0) / 10000, 4)
            from cultivos.parcelas_de_ciclos pc where pc.ciclo_id = c.id)::text as hectareas,
         s.monto::text as costo_acumulado, d.gastado, d.presupuesto_total, d.presupuesto_posterior, d.valor_neto
    from cultivos.ciclos c
    join cultivos.cultivos cu on cu.id = c.cultivo_id
    join empresas.localidades l on l.id = c.localidad_id
    join lateral (select sum(k.monto) as monto from cultivos.costos_del_ciclo k, p
                   where k.ciclo_id = c.id and k.fecha <= p.hasta) s on s.monto <> 0
    left join deterioro_p d on d.ciclo_id = c.id
   where c.estado <> 'anulado'
   order by c.codigo`;

/** Los reportes de dinero por ciclo: hoja de costo, movimiento de activos biológicos y cultivos en proceso. */
export class ConsultasDeReportesDeCostos {
  hojaPorRubro = (filtro: FiltroDeReporte): Promise<FilaDeReporte[]> => filasDe(hojaPorRubro(filtro));
  produccionPorCiclo = (filtro: FiltroConSuperficie): Promise<FilaDeReporte[]> => filasDe(produccionPorCiclo(filtro));
  movimientoDeActivos = (filtro: FiltroDeReporte): Promise<FilaDeReporte[]> => filasDe(movimientoDeActivos(filtro));
  cultivosEnProceso = (filtro: FiltroConSuperficie): Promise<FilaDeReporte[]> => filasDe(cultivosEnProceso(filtro));
}
