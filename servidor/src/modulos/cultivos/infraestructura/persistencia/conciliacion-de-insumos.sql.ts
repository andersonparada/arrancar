import { sql } from 'drizzle-orm';
import type { FiltroDeReporte } from '../../aplicacion/dto/reporte.dto.js';
import { periodoDe } from './lectura-de-reportes.js';

/**
 * Los dos lados de la conciliación salen de la misma localidad y de las mismas bodegas: lo aplicado (RLS de localidad y de
 * bodega de `aplicaciones`) y las salidas a producción ligadas a esas aplicaciones por el documento (CU-10, S-5).
 */
const LADOS_DE_LA_CONCILIACION = sql`
  aplicado_p as (
    select date_trunc('month', ap.fecha)::date as mes, ra.articulo_id, sum(ra.cantidad) as cantidad, sum(ra.costo) as costo
      from cultivos.aplicaciones ap join cultivos.renglones_de_aplicacion ra on ra.aplicacion_id = ap.id, p
     where ap.estado = 'vigente' and ap.fecha between p.desde and p.hasta
     group by 1, 2),
  salido_p as (
    select date_trunc('month', m.fecha)::date as mes, m.articulo_id, sum(-m.cantidad) as cantidad, sum(-m.costo_total) as costo
      from inventarios.movimientos m join inventarios.documentos d on d.id = m.documento_id, p
     where m.vigente and d.estado = 'vigente' and d.clase = 'salida_a_produccion' and d.modulo_de_origen = 'cultivos'
       and m.fecha between p.desde and p.hasta
       and exists (select 1 from cultivos.aplicaciones ap where ap.documento_de_inventario_id = d.id)
     group by 1, 2)`;

/** La conciliación por artículo y mes: lo aplicado en los ciclos contra las salidas a producción de Cultivos. */
export const conciliacionDeInsumos = (filtro: FiltroDeReporte) => sql`
  with ${periodoDe(filtro)}, ${LADOS_DE_LA_CONCILIACION}
  select coalesce(a.mes, s.mes)::text as mes, ar.nombre as articulo,
         coalesce(a.cantidad, 0)::numeric(16, 4)::text as aplicado, coalesce(s.cantidad, 0)::numeric(16, 4)::text as salido,
         (coalesce(a.cantidad, 0) - coalesce(s.cantidad, 0))::numeric(16, 4)::text as diferencia,
         coalesce(a.costo, 0)::numeric(14, 2)::text as costo_aplicado, coalesce(s.costo, 0)::numeric(14, 2)::text as costo_salido
    from aplicado_p a full join salido_p s on s.mes = a.mes and s.articulo_id = a.articulo_id
    join inventarios.articulos ar on ar.id = coalesce(a.articulo_id, s.articulo_id)
   order by 1, ar.nombre`;

/** Sin restricción de localidad: el usuario tiene el alcance total de `empresas.localidades` (igual que las políticas). */
const SIN_RESTRICCION_DE_LOCALIDAD = sql`'empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))`;

/**
 * Las salidas por consumo hechas a mano en Inventarios (sin módulo de origen) de los artículos que Cultivos aplicó o sacó
 * a producción en el período. No son diferencia. La localidad es la de la bodega o, si no, la del documento; sin ninguna,
 * solo la ve quien no tiene restricción de localidad. La RLS de `empresas.localidades` deja ver solo las asignadas.
 */
export const otrasSalidasDeInsumos = (filtro: FiltroDeReporte) => sql`
  with ${periodoDe(filtro)}, ${LADOS_DE_LA_CONCILIACION}
  select date_trunc('month', m.fecha)::date::text as mes, ar.nombre as articulo, coalesce(b.nombre, '') as bodega,
         sum(-m.cantidad)::numeric(16, 4)::text as cantidad, sum(-m.costo_total)::numeric(14, 2)::text as costo
    from inventarios.movimientos m
    join inventarios.documentos d on d.id = m.documento_id
    join inventarios.articulos ar on ar.id = m.articulo_id
    left join inventarios.bodegas b on b.id = m.bodega_id, p
   where m.vigente and d.estado = 'vigente' and d.clase = 'salida_por_consumo' and d.modulo_de_origen is null
     and m.fecha between p.desde and p.hasta
     and m.articulo_id in (select articulo_id from aplicado_p union select articulo_id from salido_p)
     and (coalesce(b.localidad_id, d.localidad_id) in (select l.id from empresas.localidades l)
          or (coalesce(b.localidad_id, d.localidad_id) is null and ${SIN_RESTRICCION_DE_LOCALIDAD}))
   group by 1, ar.nombre, b.nombre
   order by 1, ar.nombre, b.nombre`;
