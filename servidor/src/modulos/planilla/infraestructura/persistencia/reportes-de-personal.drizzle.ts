import { sql } from 'drizzle-orm';
import type { FilaDeReporte, FiltroDeReporte } from '../../aplicacion/dto/reporte.dto.js';
import {
  NUMERO_DE_PLANILLA,
  RECIBOS_Y_PLANILLAS,
  TRABAJADOR_Y_TERCERO,
  leerFilas,
  recibosVigentesEn,
  sumaDeLineas,
} from './reportes.sql.js';

/** Una fila por recibo con lo ordinario, lo extraordinario y la bonificación por separado. */
export function libroDeSalarios(filtro: FiltroDeReporte): Promise<FilaDeReporte[]> {
  return leerFilas(sql`
    select ${NUMERO_DE_PLANILLA} as planilla, t.codigo, te.nombre_mostrar as trabajador, te.dpi,
      c.nombre_del_puesto as puesto, r.periodo_desde::text as periodo_desde, r.periodo_hasta::text as periodo_hasta,
      r.dias_pagados::text as dias_pagados, x.ordinario, x.extraordinario, x.incentivo as bonificacion_incentivo,
      r.devengado - x.ordinario - x.extraordinario - x.incentivo as otros_ingresos,
      r.devengado, r.descuentos, r.neto
    from ${RECIBOS_Y_PLANILLAS} ${TRABAJADOR_Y_TERCERO}
    join planilla.condiciones c on c.id = r.condicion_id
    left join lateral (
      select ${sumaDeLineas('salario_ordinario')} as ordinario,
        ${sumaDeLineas('salario_extraordinario')} as extraordinario,
        ${sumaDeLineas('bonificacion_incentivo')} as incentivo
      from planilla.lineas_de_recibo l where l.recibo_id = r.id and l.tipo = 'ingreso'
    ) x on true
    where ${recibosVigentesEn('r.periodo_hasta', filtro)}
    order by pl.hasta, te.nombre_mostrar, r.periodo_desde`);
}

/** La base y las cuatro cuotas por trabajador y mes de seguridad social (solo recibos con planilla del IGSS). */
export function resumenDelIgss(filtro: FiltroDeReporte): Promise<FilaDeReporte[]> {
  return leerFilas(sql`
    select pl.mes_de_seguridad_social::text as mes, t.codigo, te.nombre_mostrar as trabajador,
      t.numero_de_afiliacion as afiliacion, sum(r.base_seguridad_social) as base,
      sum(x.laboral) as laboral, sum(x.patronal) as patronal, sum(x.irtra) as irtra, sum(x.intecap) as intecap
    from ${RECIBOS_Y_PLANILLAS} ${TRABAJADOR_Y_TERCERO}
    left join lateral (
      select ${sumaDeLineas('igss_laboral')} as laboral, ${sumaDeLineas('igss_patronal')} as patronal,
        ${sumaDeLineas('irtra')} as irtra, ${sumaDeLineas('intecap')} as intecap
      from planilla.lineas_de_recibo l where l.recibo_id = r.id
    ) x on true
    where r.cotiza_igss and ${recibosVigentesEn('pl.mes_de_seguridad_social', filtro)}
    group by pl.mes_de_seguridad_social, t.id, te.nombre_mostrar
    order by pl.mes_de_seguridad_social, te.nombre_mostrar`);
}

/** Los trabajadores activos a los que les falta el DPI, el NIT o la fecha de nacimiento, y lo que cobraron así. */
export function datosIncompletos({ desde, hasta }: FiltroDeReporte): Promise<FilaDeReporte[]> {
  return leerFilas(sql`
    select t.codigo, te.nombre_mostrar as trabajador,
      concat_ws(', ', case when te.dpi is null then 'DPI' end, case when te.nit is null then 'NIT' end,
        case when t.fecha_de_nacimiento is null then 'Fecha de nacimiento' end) as faltan,
      t.incompleto_desde::text as incompleto_desde, q.planillas, q.dias_pagados
    from planilla.trabajadores t join terceros.terceros te on te.id = t.tercero_id
    left join lateral (
      select string_agg(distinct ${NUMERO_DE_PLANILLA}, ', ') as planillas, coalesce(sum(r.dias_pagados), 0)::text as dias_pagados
      from ${RECIBOS_Y_PLANILLAS}
      where r.trabajador_id = t.id and r.vigente and pl.estado in ('aprobada', 'pagada')
        and r.periodo_hasta between ${desde}::date and ${hasta}::date
    ) q on true
    where t.datos_incompletos and t.activo
    order by t.incompleto_desde, te.nombre_mostrar`);
}

/** Por mes de seguridad social, lo devengado en recibos donde la empresa no cotizó al IGSS (LAT art. 23 f). */
export function sueldosNoDeducibles(filtro: FiltroDeReporte): Promise<FilaDeReporte[]> {
  return leerFilas(sql`
    select pl.mes_de_seguridad_social::text as mes, count(*)::int as recibos,
      count(distinct r.trabajador_id)::int as personas, sum(r.devengado) as devengado
    from ${RECIBOS_Y_PLANILLAS}
    where not r.cotiza_igss and ${recibosVigentesEn('pl.mes_de_seguridad_social', filtro)}
    group by pl.mes_de_seguridad_social
    order by pl.mes_de_seguridad_social`);
}
