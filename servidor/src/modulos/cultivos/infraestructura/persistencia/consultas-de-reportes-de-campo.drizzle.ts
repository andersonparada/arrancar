import { sql } from 'drizzle-orm';
import type { FilaDeReporte, FiltroDeReporte } from '../../aplicacion/dto/reporte.dto.js';
import type { FiltroConParametro, FiltroConSuperficie } from '../../aplicacion/puertos/reportes.js';
import { filasDe, periodoDe } from './lectura-de-reportes.js';
import { conciliacionDeInsumos, otrasSalidasDeInsumos } from './conciliacion-de-insumos.sql.js';
import { unidadDeCosechaDe } from './unidad-de-cosecha.sql.js';

// Lo anotado en «El día de la cuadrilla» no lleva dinero (lo paga Planilla) y sus jornales son la suma exacta de las
// partes, redondeada al final.
const jornales = (filtro: FiltroDeReporte) => sql`
  with ${periodoDe(filtro)},
  labor_p as (
    select l.*, l.origen_de_jornales = 'planilla' as del_dia from cultivos.labores l, p
     where l.estado = 'vigente' and l.fecha between p.desde and p.hasta)
  select ci.codigo as ciclo, coalesce(pa.codigo, 'Todo el ciclo') as parcela, tl.nombre as labor,
         coalesce(t.nombre, 'Sin detalle de trabajadores') as trabajador,
         round(sum(coalesce(t.parte, t.jornales, l.jornales)), 2)::text as jornales,
         sum(case when not l.del_dia then coalesce(t.monto, l.costo_de_jornales) end)::text as costo,
         sum(case when not l.del_dia then coalesce(t.prestaciones + t.cuotas_patronales, l.carga_laboral) end)::text
           as carga_laboral,
         sum(case when not l.del_dia
               then coalesce(t.monto + t.prestaciones + t.cuotas_patronales, l.costo_de_jornales + l.carga_laboral) end)::text
           as devengado,
         sum(coalesce(t.unidades, case when t.labor_id is null then l.unidades end))::text as unidades,
         l.unidad, case when l.del_dia then 'Lo paga Planilla' end as pago
    from labor_p l
    join cultivos.ciclos ci on ci.id = l.ciclo_id
    join cultivos.tipos_de_labor tl on tl.id = l.tipo_de_labor_id
    left join parcelas.parcelas pa on pa.id = l.parcela_id
    left join cultivos.trabajadores_de_labor t on t.labor_id = l.id and t.vigente
   group by ci.codigo, pa.codigo, tl.nombre, t.nombre, l.unidad, l.del_dia
   order by ci.codigo, 2, tl.nombre, 4`;

/**
 * Los jornales de cada trabajador que no están en el IGSS (con detalle por renglón, o los de la labor sin detalle). Lo de
 * «El día de la cuadrilla» no entra: su afiliación y su cuota son de Planilla.
 */
const SIN_IGSS = sql`sin_p as (
  select l.fecha, l.localidad_id, l.ciclo_id, coalesce(t.nombre, 'Sin detalle de trabajadores') as trabajador,
         greatest(coalesce(l.tarifa, 0) - l.bonificacion_diaria, 0) as base_diaria,
         case when t.labor_id is null then l.jornales - l.jornales_con_igss
              when t.afiliado_igss then 0 else t.jornales end as jornales
    from cultivos.labores l left join cultivos.trabajadores_de_labor t on t.labor_id = l.id and t.vigente, p
   where l.estado = 'vigente' and l.origen_de_jornales = 'cultivos' and l.fecha between p.desde and p.hasta)`;

const jornalesSinIgss = (filtro: FiltroConParametro) => sql`
  with ${periodoDe(filtro)}, ${SIN_IGSS}
  select date_trunc('month', s.fecha)::date::text as mes, lo.nombre as localidad, ci.codigo as ciclo, s.trabajador,
         sum(s.jornales)::text as jornales, round(sum(s.jornales * s.base_diaria), 2)::text as base,
         round(sum(s.jornales * s.base_diaria) * ${filtro.porcentaje}::numeric / 100, 2)::text as cuota_omitida
    from sin_p s
    join cultivos.ciclos ci on ci.id = s.ciclo_id
    join empresas.localidades lo on lo.id = s.localidad_id
   where s.jornales > 0
   group by 1, lo.nombre, ci.codigo, s.trabajador
   order by 1, lo.nombre, ci.codigo, s.trabajador`;

const perdidas = (filtro: FiltroDeReporte) => sql`
  with ${periodoDe(filtro)}
  select pe.fecha::text as fecha, ci.codigo as ciclo, pe.causa, pe.monto::text as monto, pe.soporte,
         coalesce(pe.referencia_del_soporte, '') as referencia,
         case when pe.soporte in ('ninguno', 'informe_tecnico') then 'Sí' else 'No' end as sin_acta,
         case when pe.archivo_id is null then 'No' else 'Sí' end as acta_adjunta
    from cultivos.perdidas pe join cultivos.ciclos ci on ci.id = pe.ciclo_id, p
   where pe.estado = 'vigente' and pe.fecha between p.desde and p.hasta
   order by pe.fecha, ci.codigo`;

const rendimientos = (filtro: FiltroConSuperficie) => sql`
  with ${periodoDe(filtro)},
  cosecha_p as (
    select c.ciclo_id, sum(rc.cantidad) as cantidad
      from cultivos.renglones_de_cosecha rc join cultivos.cosechas c on c.id = rc.cosecha_id, p
     where c.estado = 'vigente' and rc.papel = 'principal' and c.fecha between p.desde and p.hasta
     group by 1)
  select extract(year from coalesce(ci.fecha_de_siembra, ci.fecha_de_siembra_planeada))::int::text as anio,
         cu.nombre as cultivo, coalesce(va.nombre, 'Sin variedad') as variedad, ci.codigo as ciclo,
         round(a.m2 / ${filtro.unidad.m2PorUnidad}::numeric, 4)::text as superficie, round(a.m2 / 10000, 4)::text as hectareas,
         round(co.cantidad, 4)::text as cosechado, ${unidadDeCosechaDe('ci')} as unidad_de_cosecha,
         round(co.cantidad / nullif(a.m2 / ${filtro.unidad.m2PorUnidad}::numeric, 0), 2)::text as rendimiento
    from cosecha_p co
    join cultivos.ciclos ci on ci.id = co.ciclo_id
    join cultivos.cultivos cu on cu.id = ci.cultivo_id
    left join cultivos.variedades va on va.id = ci.variedad_id
    left join (select ciclo_id, sum(area_sembrada_m_2) as m2 from cultivos.parcelas_de_ciclos group by 1) a
      on a.ciclo_id = ci.id
   order by 1, cu.nombre, ci.codigo`;

/** Lo cosechado de cada parcela del ciclo; lo que se cosechó sin decir de qué parcela sale en «Sin parcela», sin repartir. */
const rendimientosPorParcela = (filtro: FiltroConSuperficie) => sql`
  with ${periodoDe(filtro)},
  cosecha_p as (
    select c.ciclo_id, c.parcela_id, sum(rc.cantidad) as cantidad
      from cultivos.renglones_de_cosecha rc join cultivos.cosechas c on c.id = rc.cosecha_id, p
     where c.estado = 'vigente' and rc.papel = 'principal' and c.fecha between p.desde and p.hasta
     group by 1, 2),
  filas_p as (
    select ciclo_id, parcela_id from cosecha_p
    union
    select pc.ciclo_id, pc.parcela_id from cultivos.parcelas_de_ciclos pc where pc.ciclo_id in (select ciclo_id from cosecha_p))
  select ci.codigo as ciclo, coalesce(pa.codigo, 'Sin parcela') as parcela,
         round(pc.area_sembrada_m_2 / ${filtro.unidad.m2PorUnidad}::numeric, 4)::text as superficie,
         round(pc.area_sembrada_m_2 / 10000, 4)::text as hectareas, round(coalesce(co.cantidad, 0), 4)::text as cosechado,
         ${unidadDeCosechaDe('ci')} as unidad_de_cosecha,
         round(coalesce(co.cantidad, 0) / nullif(pc.area_sembrada_m_2 / ${filtro.unidad.m2PorUnidad}::numeric, 0), 2)::text
           as rendimiento
    from filas_p x
    join cultivos.ciclos ci on ci.id = x.ciclo_id
    left join cosecha_p co on co.ciclo_id = x.ciclo_id and co.parcela_id is not distinct from x.parcela_id
    left join cultivos.parcelas_de_ciclos pc on pc.ciclo_id = x.ciclo_id and pc.parcela_id = x.parcela_id
    left join parcelas.parcelas pa on pa.id = x.parcela_id
   order by ci.codigo, x.parcela_id is null, pa.codigo`;

const registroDeAplicaciones = (filtro: FiltroDeReporte) => sql`
  with ${periodoDe(filtro)}
  select ap.fecha::text as fecha, ci.codigo as ciclo, coalesce(pa.codigo, 'Todo el ciclo') as parcela,
         ar.nombre as producto, coalesce(di.ingrediente_activo, '') as ingrediente_activo,
         coalesce(di.registro, '') as registro, ra.cantidad::text as cantidad,
         ra.dosis_por_hectarea::text as dosis_por_hectarea, coalesce(ap.aplicador, '') as aplicador,
         ap.carencia_hasta::text as carencia_hasta
    from cultivos.aplicaciones ap
    join cultivos.renglones_de_aplicacion ra on ra.aplicacion_id = ap.id
    join cultivos.ciclos ci on ci.id = ap.ciclo_id
    join inventarios.articulos ar on ar.id = ra.articulo_id
    left join parcelas.parcelas pa on pa.id = ap.parcela_id
    left join cultivos.datos_de_insumos di on di.articulo_id = ra.articulo_id, p
   where ap.estado = 'vigente' and ap.fecha between p.desde and p.hasta
   order by ap.fecha, ci.codigo, ar.nombre`;

const cosechasEnCarencia = (filtro: FiltroDeReporte) => sql`
  with ${periodoDe(filtro)}
  select co.fecha::text as fecha, ci.codigo as ciclo, case when co.anio = 0 then co.numero::text else co.anio::text || '-' || co.numero::text end as cosecha
    from cultivos.cosechas co join cultivos.ciclos ci on ci.id = co.ciclo_id, p
   where co.estado = 'vigente' and co.aviso_de_carencia and co.fecha between p.desde and p.hasta
   order by co.fecha, ci.codigo`;

/** Los reportes de la operación de campo: insumos, jornales, pérdidas, rendimientos y registro de aplicaciones. */
export class ConsultasDeReportesDeCampo {
  conciliacionDeInsumos = (filtro: FiltroDeReporte): Promise<FilaDeReporte[]> => filasDe(conciliacionDeInsumos(filtro));
  jornales = (filtro: FiltroDeReporte): Promise<FilaDeReporte[]> => filasDe(jornales(filtro));
  jornalesSinIgss = (filtro: FiltroConParametro): Promise<FilaDeReporte[]> => filasDe(jornalesSinIgss(filtro));
  perdidas = (filtro: FiltroDeReporte): Promise<FilaDeReporte[]> => filasDe(perdidas(filtro));
  rendimientos = (filtro: FiltroConSuperficie): Promise<FilaDeReporte[]> => filasDe(rendimientos(filtro));
  rendimientosPorParcela = (filtro: FiltroConSuperficie): Promise<FilaDeReporte[]> =>
    filasDe(rendimientosPorParcela(filtro));
  otrasSalidasDeInsumos = (filtro: FiltroDeReporte): Promise<FilaDeReporte[]> => filasDe(otrasSalidasDeInsumos(filtro));
  registroDeAplicaciones = (filtro: FiltroDeReporte): Promise<FilaDeReporte[]> =>
    filasDe(registroDeAplicaciones(filtro));
  cosechasEnCarencia = (filtro: FiltroDeReporte): Promise<FilaDeReporte[]> => filasDe(cosechasEnCarencia(filtro));
}
