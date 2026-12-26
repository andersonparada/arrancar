import { sql } from 'drizzle-orm';
import type { FilaDeReporte, FiltroDeReporte } from '../../aplicacion/dto/reporte.dto.js';
import { filasDe, periodoDe } from './lectura-de-reportes.js';

/**
 * A dónde fue la salida `s` (documento `d`). Los documentos llevan la seguridad de bodegas: el de una que el usuario no
 * ve no llega, pero su monto se cuenta igual para que el total no cambie según quién mira.
 */
const DESTINO_DE_LA_SALIDA = sql`case
  when d.id is null then 'Salida de una bodega que usted no ve'
  else case d.clase
      when 'salida_por_venta' then 'Venta'
      when 'salida_especial' then case d.causa
          when 'retiro_del_dueno' then 'Retiro del propietario' when 'donacion' then 'Donación' else 'Muestra' end
      when 'ajuste' then 'Faltante'
      when 'salida_a_produccion' then 'Usado en producción'
      when 'salida_de_traslado' then 'Traslado entre bodegas'
      when 'salida_por_consumo' then case d.destino
          when 'obra_de_activo_fijo' then 'Obra de activo fijo'
          when 'mantenimiento_de_activo_fijo' then 'Mantenimiento de activo fijo'
          when 'consumo_interno' then 'Consumo interno'
          when 'otro_modulo' then 'Consumo de otra área' else 'Consumo (gasto)' end
      else 'Otra salida' end
    || case when d.estado = 'vigente' then '' else ' (anulada después del cierre)' end
  end`;

/**
 * El deterioro de los cierres vigentes con fecha en el período: lo que tocó a cada salida ya hecha
 * (`deterioro_por_salida`) y, como la diferencia contra el total del cierre, lo que no tenía salida.
 */
const consulta = (filtro: FiltroDeReporte) => sql`
  with ${periodoDe(filtro)},
  cierres_p as (
    select k.id, k.ciclo_id, k.fecha, k.deterioro from cultivos.cierres_de_ciclo k cross join p
     where k.estado = 'vigente' and k.deterioro > 0 and k.fecha between p.desde and p.hasta),
  partes_p as (
    select k.id as cierre_id, ${DESTINO_DE_LA_SALIDA} as destino, ds.monto
      from cierres_p k
      join cultivos.deterioro_por_salida ds on ds.cierre_id = k.id
      left join inventarios.movimientos s on s.id = ds.movimiento_de_salida_id
      left join inventarios.documentos d on d.id = s.documento_id
    union all
    select k.id, 'Sin salida a la fecha del cierre',
           k.deterioro - coalesce((select sum(x.monto) from cultivos.deterioro_por_salida x where x.cierre_id = k.id), 0)
      from cierres_p k)
  select c.codigo as ciclo, cu.nombre as cultivo, k.fecha::text as fecha, t.destino, round(sum(t.monto), 2)::text as monto
    from partes_p t
    join cierres_p k on k.id = t.cierre_id
    join cultivos.ciclos c on c.id = k.ciclo_id
    join cultivos.cultivos cu on cu.id = c.cultivo_id
   group by 1, 2, 3, 4
  having sum(t.monto) <> 0
   order by 3, 1, 4`;

export const deterioroPorDestino = (filtro: FiltroDeReporte): Promise<FilaDeReporte[]> => filasDe(consulta(filtro));
