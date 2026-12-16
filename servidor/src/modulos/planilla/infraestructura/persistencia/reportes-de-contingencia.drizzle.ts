import { sql, type SQL } from 'drizzle-orm';
import type { FilaDeReporte, FiltroDeReporte } from '../../aplicacion/dto/reporte.dto.js';
import {
  RECIBOS_Y_PLANILLAS,
  TRABAJADOR_Y_TERCERO,
  leerFilas,
  recibosVigentesEn,
  sumaDeLineas,
} from './reportes.sql.js';

/** Las tasas del IGSS (y el INTECAP si la empresa lo aplica) vigentes al fin del período de cada recibo, en porcentaje. */
const tasaDe = (clave: string): SQL =>
  sql`coalesce((select pp.valor from planilla.parametros_legales pp
    where pp.clave = ${clave} and pp.vigente_desde <= r.periodo_hasta
    order by pp.vigente_desde desc, pp.version desc limit 1), 0)`;

/** Lo que se habría pagado al IGSS, IRTRA e INTECAP por los recibos que cumplen `condicion`, a dos decimales. */
function cuotasOmitidas(condicion: SQL, filtro: FiltroDeReporte, de: SQL): SQL {
  return sql`(select round(sum(r.base_seguridad_social * (${tasaDe('igss_laboral_pct')} + ${tasaDe('igss_patronal_pct')}
      + ${tasaDe('irtra_pct')} + ${tasaDe('intecap_pct')} * coalesce((select case when d.aplica_intecap then 1 else 0 end
        from planilla.datos_patronales d limit 1), 1)) / 100), 2)
    from ${RECIBOS_Y_PLANILLAS} where r.trabajador_id = ${de} and ${condicion} and ${recibosVigentesEn('r.periodo_hasta', filtro)})`;
}

function empresaNoInscrita(filtro: FiltroDeReporte): SQL {
  const cuotas = sql`(select round(sum(r.base_seguridad_social * (${tasaDe('igss_patronal_pct')} + ${tasaDe('irtra_pct')}
      + ${tasaDe('igss_laboral_pct')}) / 100), 2) from ${RECIBOS_Y_PLANILLAS}
    where r.afiliado_igss and not r.cotiza_igss and ${recibosVigentesEn('r.periodo_hasta', filtro)})`;
  return sql`select 'empresa_no_inscrita' as aviso, null::text as trabajador, null::text as desde,
      'La empresa no tiene inscripción vigente en el IGSS (sin inscribir o en trámite).' as detalle, ${cuotas} as monto
    where not exists (select 1 from planilla.datos_patronales d where d.estado_de_inscripcion = 'inscrita')
      and exists (select 1 from planilla.trabajadores t where t.activo)`;
}

function sinIgss(filtro: FiltroDeReporte): SQL {
  const cuotas = cuotasOmitidas(sql`not r.afiliado_igss`, filtro, sql`t.id`);
  return sql`select 'trabajador_sin_igss', te.nombre_mostrar, null::text,
      'Sin afiliación al IGSS: ' || coalesce(t.motivo_sin_igss, 'sin motivo anotado'), ${cuotas}
    from planilla.trabajadores t join terceros.terceros te on te.id = t.tercero_id
    where t.activo and not t.afiliado_igss`;
}

function bajoElMinimo({ desde, hasta }: FiltroDeReporte): SQL {
  return sql`select 'salario_bajo_el_minimo', null::text, pl.desde::text,
      'Planilla ' || pl.numero || '-' || pl.anio || ' aprobada con salario bajo el mínimo: ' || pl.motivo_bajo_minimo, null::numeric
    from planilla.planillas pl
    where pl.motivo_bajo_minimo is not null and pl.estado in ('aprobada', 'pagada')
      and pl.hasta between ${desde}::date and ${hasta}::date`;
}

function sinContratoEscrito(): SQL {
  return sql`select 'sin_contrato_escrito', te.nombre_mostrar, rl.fecha_de_inicio::text,
      'Relación vigente sin contrato escrito; el contrato verbal solo se permite en los casos del Código de Trabajo (art. 27).', null::numeric
    from planilla.relaciones_laborales rl join planilla.trabajadores t on t.id = rl.trabajador_id
    join terceros.terceros te on te.id = t.tercero_id
    where rl.fecha_de_fin is null and not rl.contrato_escrito and t.activo`;
}

function sinDocumento(filtro: FiltroDeReporte): SQL {
  return sql`select 'dias_pagados_sin_dpi', te.nombre_mostrar, min(r.periodo_desde)::text,
      sum(r.dias_pagados)::text || ' días pagados sin DPI en el período.', null::numeric
    from ${RECIBOS_Y_PLANILLAS} ${TRABAJADOR_Y_TERCERO}
    where r.sin_documento and ${recibosVigentesEn('r.periodo_hasta', filtro)}
    group by t.id, te.nombre_mostrar`;
}

function productividad(filtro: FiltroDeReporte): SQL {
  return sql`select 'bonificacion_de_productividad_documentada', te.nombre_mostrar, min(r.periodo_desde)::text,
      'Pagada como bonificación de productividad documentada: la empresa debe conservar el respaldo.', ${sumaDeLineas('bonificacion_productividad_documentada')}
    from ${RECIBOS_Y_PLANILLAS} ${TRABAJADOR_Y_TERCERO}
    join planilla.lineas_de_recibo l on l.recibo_id = r.id and l.naturaleza = 'bonificacion_productividad_documentada'
    where ${recibosVigentesEn('r.periodo_hasta', filtro)}
    group by t.id, te.nombre_mostrar`;
}

function terminaciones({ desde, hasta }: FiltroDeReporte): SQL {
  return sql`select case when rl.causa_de_fin = 'fallecimiento' then 'prestacion_post_mortem_fuera_del_sistema'
        when rl.tipo_de_contrato = 'indefinido' then 'indemnizacion_fuera_del_sistema'
        else 'terminacion_antes_del_plazo' end, te.nombre_mostrar, rl.fecha_de_fin::text,
      'Terminó por ' || replace(rl.causa_de_fin, '_', ' ') || ': la indemnización o la prestación no la calcula el sistema.', null::numeric
    from planilla.relaciones_laborales rl join planilla.trabajadores t on t.id = rl.trabajador_id
    join terceros.terceros te on te.id = t.tercero_id
    where rl.causa_de_fin in ('despido_injustificado', 'fallecimiento') and rl.fecha_de_fin between ${desde}::date and ${hasta}::date`;
}

function sinFiniquito({ desde, hasta }: FiltroDeReporte): SQL {
  return sql`select 'relacion_terminada_sin_finiquito', te.nombre_mostrar, rl.fecha_de_fin::text,
      'La relación terminó y no tiene finiquito en una planilla vigente.', null::numeric
    from planilla.relaciones_laborales rl join planilla.trabajadores t on t.id = rl.trabajador_id
    join terceros.terceros te on te.id = t.tercero_id
    where rl.fecha_de_fin between ${desde}::date and ${hasta}::date
      and not exists (select 1 from planilla.recibos f where f.relacion_id = rl.id and f.vigente and f.tipo_de_planilla = 'finiquito')`;
}

/** Cada aviso de contingencia es una fila; las cuotas del IGSS solo se calculan donde el aviso las pide. */
export function contingenciaLaboral(filtro: FiltroDeReporte): Promise<FilaDeReporte[]> {
  const partes = [
    empresaNoInscrita(filtro),
    sinIgss(filtro),
    bajoElMinimo(filtro),
    sinContratoEscrito(),
    sinDocumento(filtro),
    productividad(filtro),
    terminaciones(filtro),
    sinFiniquito(filtro),
  ];
  return leerFilas(sql`select * from (${sql.join(
    partes.map((parte) => sql`(${parte})`),
    sql` union all `,
  )}) c(aviso, trabajador, desde, detalle, monto)
    order by 1, 2`);
}
