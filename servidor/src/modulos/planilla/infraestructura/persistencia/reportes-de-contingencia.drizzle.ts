import { sql, type SQL } from 'drizzle-orm';
import type { AvisoDeContingencia } from '../../dominio/contingencia-laboral.js';
import type { FilaDeReporte, FiltroDeReporte } from '../../aplicacion/dto/reporte.dto.js';
import type { OpcionesDeContingencia } from '../../aplicacion/puertos/puertos-de-reportes.js';
import type { ReciboSinCotizar } from '../../aplicacion/reportes/contingencia/hechos-de-contingencia.js';
import { TEXTOS_DE_CONTINGENCIA } from '../../aplicacion/reportes/contingencia/textos-de-contingencia.js';
import {
  PLANILLA_CERRADA,
  RECIBOS_Y_PLANILLAS,
  TRABAJADOR_Y_TERCERO,
  leerFilas,
  recibosVigentesEn,
  sumaDeLineas,
} from './reportes.sql.js';

const NULO_DE_PERSONA = sql`null::uuid`;

/** El texto de un aviso como parámetro de texto (así la unión de consultas no duda de su tipo). */
const texto = (aviso: AvisoDeContingencia): SQL => sql`${TEXTOS_DE_CONTINGENCIA[aviso]}::text`;

/** Una tasa del IGSS (o del INTECAP) vigente al fin del período de cada recibo, en porcentaje y como texto. */
const tasaDe = (clave: string): SQL =>
  sql`coalesce((select pp.valor from planilla.parametros_legales pp
    where pp.clave = ${clave} and pp.vigente_desde <= r.periodo_hasta
    order by pp.vigente_desde desc, pp.version desc limit 1), 0)::text`;

/**
 * Los recibos donde no se cotizó al IGSS, con la base y las tasas vigentes a su fin: de ahí salen las cuotas omitidas con las
 * mismas cuentas que la provisión de cada recibo (C16, `montoDeCuotasOmitidas`).
 */
export async function recibosSinCotizar(filtro: FiltroDeReporte): Promise<ReciboSinCotizar[]> {
  const filas = await leerFilas(sql`
    select r.trabajador_id, r.afiliado_igss as afiliado, (r.base_seguridad_social * 100)::bigint::text as base,
      ${tasaDe('igss_laboral_pct')} as igss_laboral_pct, ${tasaDe('igss_patronal_pct')} as igss_patronal_pct,
      ${tasaDe('irtra_pct')} as irtra_pct, ${tasaDe('intecap_pct')} as intecap_pct,
      coalesce((select d.aplica_irtra from planilla.datos_patronales d limit 1), true) as aplica_irtra,
      coalesce((select d.aplica_intecap from planilla.datos_patronales d limit 1), true) as aplica_intecap
    from ${RECIBOS_Y_PLANILLAS}
    where not r.cotiza_igss and r.base_seguridad_social > 0 and ${recibosVigentesEn('r.periodo_hasta', filtro)}`);
  return filas.map((fila) => ({
    trabajadorId: String(fila['trabajadorId']),
    afiliado: String(fila['afiliado']) === 'true',
    base: Number(fila['base']),
    igssLaboralPct: String(fila['igssLaboralPct']),
    igssPatronalPct: String(fila['igssPatronalPct']),
    irtraPct: String(fila['irtraPct']),
    intecapPct: String(fila['intecapPct']),
    aplicaIrtra: String(fila['aplicaIrtra']) === 'true',
    aplicaIntecap: String(fila['aplicaIntecap']) === 'true',
  }));
}

function empresaNoInscrita(): SQL {
  return sql`select 'empresa_no_inscrita' as aviso, ${NULO_DE_PERSONA} as trabajador_id, null::text as trabajador, null::text as desde,
      ${texto('empresa_no_inscrita')} as detalle, null::numeric as monto
    where not exists (select 1 from planilla.datos_patronales d where d.estado_de_inscripcion = 'inscrita')
      and exists (select 1 from planilla.trabajadores t where t.activo)`;
}

function sinIgss(): SQL {
  return sql`select 'trabajador_sin_igss', t.id, te.nombre_mostrar, null::text,
      ${texto('trabajador_sin_igss')} || ' ' || coalesce(t.motivo_sin_igss, 'Sin motivo anotado.'), null::numeric
    from planilla.trabajadores t join terceros.terceros te on te.id = t.tercero_id
    where t.activo and not t.afiliado_igss`;
}

function bajoElMinimo({ desde, hasta }: FiltroDeReporte): SQL {
  return sql`select 'salario_bajo_el_minimo', ${NULO_DE_PERSONA}, null::text, pl.desde::text,
      'Planilla ' || concat_ws('-', pl.numero, nullif(pl.anio, 0)) || ' aprobada con salario bajo el mínimo o días sin completar: '
        || pl.motivo_bajo_minimo, null::numeric
    from planilla.planillas pl
    where pl.motivo_bajo_minimo is not null and pl.estado in ('aprobada', 'pagada')
      and pl.hasta between ${desde}::date and ${hasta}::date`;
}

/**
 * Los días pagados sin DPI en el **año calendario** del corte, con la misma cuenta del control P-15 (`dias_sin_documento_del_anio`)
 * y del límite `planilla.sin_dpi.dias_por_anio`.
 */
function sinDocumento({ hasta }: FiltroDeReporte, diasPorAnio: number): SQL {
  return sql`select 'dias_pagados_sin_dpi', t.id, te.nombre_mostrar, min(r.periodo_desde)::text,
      sum(r.dias_pagados)::text || ' días pagados sin DPI en el año (el control interno es de ' || ${diasPorAnio}::text || ' días por año).',
      null::numeric
    from ${RECIBOS_Y_PLANILLAS} ${TRABAJADOR_Y_TERCERO}
    where r.sin_documento and r.vigente and ${PLANILLA_CERRADA}
      and r.periodo_hasta between date_trunc('year', ${hasta}::date)::date and ${hasta}::date
    group by t.id, te.nombre_mostrar`;
}

/** Cuántas personas activas están dadas de alta sin DPI: el detalle está en el reporte «Datos incompletos». */
function altasSinDocumento(): SQL {
  return sql`select 'altas_sin_documento', ${NULO_DE_PERSONA}, null::text, null::text,
      ${texto('altas_sin_documento')} || ' ' || count(*)::text || ' persona(s).', null::numeric
    from planilla.trabajadores t join terceros.terceros te on te.id = t.tercero_id
    where t.activo and t.datos_incompletos and te.dpi is null
    having count(*) > 0`;
}

function productividad(filtro: FiltroDeReporte): SQL {
  return sql`select 'bonificacion_de_productividad_documentada', t.id, te.nombre_mostrar, min(r.periodo_desde)::text,
      ${texto('bonificacion_de_productividad_documentada')}, ${sumaDeLineas('bonificacion_productividad_documentada')}
    from ${RECIBOS_Y_PLANILLAS} ${TRABAJADOR_Y_TERCERO}
    join planilla.lineas_de_recibo l on l.recibo_id = r.id and l.naturaleza = 'bonificacion_productividad_documentada'
    where ${recibosVigentesEn('r.periodo_hasta', filtro)}
    group by t.id, te.nombre_mostrar`;
}

/** Los avisos que el cálculo dejó en los recibos (sin cifras): los lee tal como se guardaron, sin repetir la regla. */
function avisosDeRecibos(filtro: FiltroDeReporte): SQL {
  return sql`select case a.codigo when 'prestaciones_fuera_de_este_documento' then 'prestaciones_excluidas' else a.codigo end,
      t.id, te.nombre_mostrar, min(r.periodo_desde)::text,
      case a.codigo when 'periodo_anterior_sin_historial' then ${texto('periodo_anterior_sin_historial')}
        when 'saldo_de_deuda_sin_cubrir' then ${texto('saldo_de_deuda_sin_cubrir')}
        else ${texto('prestaciones_excluidas')} end, null::numeric
    from ${RECIBOS_Y_PLANILLAS} ${TRABAJADOR_Y_TERCERO}
    cross join lateral jsonb_to_recordset(r.avisos) as a(codigo text)
    where a.codigo in ('periodo_anterior_sin_historial', 'saldo_de_deuda_sin_cubrir', 'prestaciones_fuera_de_este_documento')
      and ${recibosVigentesEn('r.periodo_hasta', filtro)}
    group by a.codigo, t.id, te.nombre_mostrar`;
}

/**
 * Las comisiones que los recibos marcaron sin descanso (con su sexta parte como monto) o sin asueto (sin monto). El
 * monto sale de las líneas del recibo.
 */
function comisionesSinPagarAparte(filtro: FiltroDeReporte): SQL {
  // Sin días anotados tampoco se pagó el asueto: es la misma contingencia.
  const codigo = sql.raw(`case a.codigo when 'comision_asueto_sin_dias' then 'comision_sin_asueto' else a.codigo end`);
  return sql`select ${codigo}, t.id, te.nombre_mostrar, min(r.periodo_desde)::text,
      case a.codigo when 'comision_sin_descanso' then ${texto('comision_sin_descanso')}
        else ${texto('comision_sin_asueto')} end,
      sum(case when a.codigo = 'comision_sin_descanso' then (select round(sum(l.monto) / 6, 2)
        from planilla.lineas_de_recibo l where l.recibo_id = r.id and l.naturaleza = 'comision'
          and l.origen <> 'sistema') end)
    from ${RECIBOS_Y_PLANILLAS} ${TRABAJADOR_Y_TERCERO}
    cross join lateral jsonb_to_recordset(r.avisos) as a(codigo text)
    where a.codigo in ('comision_sin_descanso', 'comision_sin_asueto', 'comision_asueto_sin_dias')
      and ${recibosVigentesEn('r.periodo_hasta', filtro)}
    group by 1, 5, t.id, te.nombre_mostrar`;
}

/**
 * ¿Otra planilla aprobada después calculó esa fecha? La calculan la ordinaria y la complementaria que toman alguna novedad
 * de la persona en ella, así que manda la suya aunque ya no deje aviso (subió lo ganado o pagó el complemento). El finiquito
 * también toma novedades de monto, pero no calcula días: la deuda sigue.
 */
const CALCULADA_DESPUES = sql.raw(`exists (select 1 from planilla.novedades n
    join planilla.planillas pl on pl.id = n.planilla_id
    join planilla.recibos r on r.planilla_id = pl.id and r.trabajador_id = n.trabajador_id
    where n.trabajador_id = d.trabajador_id and n.fecha = d.fecha and n.estado = 'vigente' and r.vigente
      and pl.tipo in ('ordinaria', 'complementaria') and pl.estado in ('aprobada', 'pagada')
      and pl.aprobada_en > d.aprobada_en)`);

/**
 * Los días que quedaron sin completar, por persona: de cada fecha rige lo que dijo la última planilla que la calculó, que
 * ya descuenta lo pagado antes; si esa no dejó aviso, la fecha sale del reporte.
 */
function diasSinCompletar(filtro: FiltroDeReporte): SQL {
  return sql`select d.codigo, d.trabajador_id, d.trabajador, min(d.fecha)::text,
      case d.codigo when 'complemento_no_pagado' then ${texto('complemento_no_pagado')}
        else ${texto('jornal_no_completado')} end || ' ' || count(*)::text || ' día(s).',
      sum(d.monto)
    from (
      select distinct on (t.id, a.codigo, a.detalle) t.id as trabajador_id, te.nombre_mostrar as trabajador, a.codigo,
        a.detalle::date as fecha, a.monto::numeric as monto, pl.aprobada_en
      from ${RECIBOS_Y_PLANILLAS} ${TRABAJADOR_Y_TERCERO}
      cross join lateral jsonb_to_recordset(r.avisos) as a(codigo text, detalle text, monto text)
      where a.codigo in ('complemento_no_pagado', 'jornal_no_completado') and ${recibosVigentesEn('r.periodo_hasta', filtro)}
      order by t.id, a.codigo, a.detalle, pl.aprobada_en desc
    ) d
    where not ${CALCULADA_DESPUES}
    group by d.codigo, d.trabajador_id, d.trabajador`;
}

/**
 * Lo que un día dejó por revisar y nadie atendió, de una fecha que ya cubre una planilla cerrada del grupo con que la
 * persona cobraba ese día: ninguna la detendrá ya (PL-DIA §8.5). Sin monto, porque no se sabe hasta atenderlo.
 */
function trabajoPorRevisar({ hasta }: FiltroDeReporte): SQL {
  return sql`select 'trabajo_por_revisar', t.id, te.nombre_mostrar, min(d.fecha)::text,
      ${texto('trabajo_por_revisar')} || ' ' || count(distinct d.fecha)::text || ' día(s).', null::numeric
    from planilla.revisiones_del_dia v
    join planilla.dias_de_cuadrilla d on d.id = v.dia_id and d.estado = 'vigente'
    join planilla.trabajadores t on t.id = v.trabajador_id
    join terceros.terceros te on te.id = t.tercero_id
    where v.vigente and v.estado = 'pendiente' and d.fecha <= ${hasta}::date and exists (
      select 1 from planilla.relaciones_laborales rl
        join planilla.condiciones c on c.relacion_id = rl.id
        join planilla.planillas pl on pl.grupo_de_pago_id = c.grupo_de_pago_id
       where rl.trabajador_id = v.trabajador_id
         and rl.fecha_de_inicio <= d.fecha and (rl.fecha_de_fin is null or rl.fecha_de_fin >= d.fecha)
         and c.vigente_desde <= d.fecha and (c.vigente_hasta is null or c.vigente_hasta >= d.fecha)
         and pl.tipo = 'ordinaria' and pl.estado in ('aprobada', 'pagada') and d.fecha between pl.desde and pl.hasta)
    group by t.id, te.nombre_mostrar`;
}

/** Lo que se atendió pagando menos de lo que manda la ley: la diferencia se sigue debiendo. */
function trabajoPagadoBajoLoDeLey({ hasta }: FiltroDeReporte): SQL {
  return sql`select 'trabajo_pagado_bajo_lo_de_ley', t.id, te.nombre_mostrar, min(d.fecha)::text,
      ${texto('trabajo_pagado_bajo_lo_de_ley')} || ' ' || count(distinct d.fecha)::text || ' día(s).', null::numeric
    from planilla.revisiones_del_dia v
    join planilla.dias_de_cuadrilla d on d.id = v.dia_id and d.estado = 'vigente'
    join planilla.trabajadores t on t.id = v.trabajador_id
    join terceros.terceros te on te.id = t.tercero_id
    where v.vigente and v.bajo_lo_de_ley and d.fecha <= ${hasta}::date
    group by t.id, te.nombre_mostrar`;
}

/** Lo que el cálculo provisionó de cuotas omitidas (C16): solo existe si la empresa eligió provisionarlas. */
function provisionDeCuotas(filtro: FiltroDeReporte): SQL {
  return sql`select 'provision_de_cuotas_omitidas', t.id, te.nombre_mostrar, min(r.periodo_desde)::text,
      ${texto('provision_de_cuotas_omitidas')}, ${sumaDeLineas('provision_cuotas_omitidas')}
    from ${RECIBOS_Y_PLANILLAS} ${TRABAJADOR_Y_TERCERO}
    join planilla.lineas_de_recibo l on l.recibo_id = r.id and l.naturaleza = 'provision_cuotas_omitidas'
    where ${recibosVigentesEn('r.periodo_hasta', filtro)}
    group by t.id, te.nombre_mostrar`;
}

/**
 * Los avisos de la contingencia que salen de los datos de la planilla (empresa sin inscribir, sin IGSS, bajo el mínimo,
 * sin DPI en el año, altas sin DPI, productividad y lo que los recibos avisaron). Las cuotas de quien no cotizó las pone el caso de uso.
 */
export function contingenciaDePlanilla(
  filtro: FiltroDeReporte,
  opciones: OpcionesDeContingencia,
): Promise<FilaDeReporte[]> {
  const partes = [
    empresaNoInscrita(),
    sinIgss(),
    bajoElMinimo(filtro),
    sinDocumento(filtro, opciones.diasSinDpiPorAnio),
    altasSinDocumento(),
    productividad(filtro),
    avisosDeRecibos(filtro),
    comisionesSinPagarAparte(filtro),
    diasSinCompletar(filtro),
    trabajoPorRevisar(filtro),
    trabajoPagadoBajoLoDeLey(filtro),
    ...(opciones.provisionar ? [provisionDeCuotas(filtro)] : []),
  ];
  return leerFilas(sql`select * from (${sql.join(
    partes.map((parte) => sql`(${parte})`),
    sql` union all `,
  )}) c(aviso, trabajador_id, trabajador, desde, detalle, monto)
    order by 1, 3`);
}
