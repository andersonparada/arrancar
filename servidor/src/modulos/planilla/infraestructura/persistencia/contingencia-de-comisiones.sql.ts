import { sql, type SQL } from 'drizzle-orm';
import type { FiltroDeReporte } from '../../aplicacion/dto/reporte.dto.js';
import { RECIBOS_Y_PLANILLAS, TRABAJADOR_Y_TERCERO, recibosVigentesEn } from './reportes.sql.js';
import { textoDeContingencia as texto } from './texto-de-contingencia.sql.js';

/** La semana anterior se aprobó después y su planilla ya pagó ese asueto: dejó de deberse. */
const ASUETO_PAGADO_DESPUES = sql.raw(`(a.codigo = 'comision_asueto_semana_anterior' and exists (
    select 1 from planilla.lineas_de_recibo l
      join planilla.recibos o on o.id = l.recibo_id
      join planilla.planillas pl on pl.id = o.planilla_id
     where o.trabajador_id = r.trabajador_id and o.vigente and pl.estado in ('aprobada', 'pagada')
       and l.fecha_del_asueto = a.detalle::date))`);

/**
 * Las comisiones que los recibos marcaron sin descanso (con su sexta parte como monto) o sin asueto (sin monto). El
 * monto sale de las líneas del recibo.
 */
export function comisionesSinPagarAparte(filtro: FiltroDeReporte): SQL {
  // Sin días anotados o sin la comisión de la semana anterior tampoco se pagó el asueto: es la misma contingencia.
  const codigo = sql.raw(`case when a.codigo in ('comision_asueto_sin_dias', 'comision_asueto_semana_anterior')
    then 'comision_sin_asueto' else a.codigo end`);
  return sql`select ${codigo}, t.id, te.nombre_mostrar, min(r.periodo_desde)::text,
      case a.codigo when 'comision_sin_descanso' then ${texto('comision_sin_descanso')}
        else ${texto('comision_sin_asueto')} end,
      sum(case when a.codigo = 'comision_sin_descanso' then (select round(sum(l.monto) / 6, 2)
        from planilla.lineas_de_recibo l where l.recibo_id = r.id and l.naturaleza = 'comision'
          and l.origen <> 'sistema') end)
    from ${RECIBOS_Y_PLANILLAS} ${TRABAJADOR_Y_TERCERO}
    cross join lateral jsonb_to_recordset(r.avisos) as a(codigo text, detalle text)
    where a.codigo in ('comision_sin_descanso', 'comision_sin_asueto', 'comision_asueto_sin_dias',
        'comision_asueto_semana_anterior')
      and not ${ASUETO_PAGADO_DESPUES}
      and ${recibosVigentesEn('r.periodo_hasta', filtro)}
    group by 1, 5, t.id, te.nombre_mostrar`;
}
