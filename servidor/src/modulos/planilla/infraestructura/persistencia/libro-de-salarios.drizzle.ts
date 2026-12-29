import { sql } from 'drizzle-orm';
import type { FilaDeReporte, FiltroDeReporte } from '../../aplicacion/dto/reporte.dto.js';
import {
  NUMERO_DE_PLANILLA,
  RECIBOS_Y_PLANILLAS,
  TRABAJADOR_Y_TERCERO,
  leerFilas,
  recibosVigentesEn,
} from './reportes.sql.js';

/** La suma de las líneas (`l`) de esas naturalezas, con un criterio extra sobre el concepto (`co`) si hace falta. */
const suma = (naturalezas: string[], extra = 'true'): string =>
  `coalesce(sum(l.monto) filter (where l.naturaleza in (${naturalezas.map((n) => `'${n}'`).join(', ')}) and ${extra}), 0)`;

/** Los séptimos y asuetos, también los de la comisión (PL-COM): nunca van sumados dentro de la comisión. */
const DE_DESCANSO = `'septimo_dia', 'asueto_pagado', 'septimo_de_comision', 'asueto_de_comision'`;
const SEPTIMO_Y_ASUETO = `co.clave_de_sistema in (${DE_DESCANSO})`;
const ES_ORDINARIO = `coalesce(co.clave_de_sistema, '') not in (${DE_DESCANSO})`;

/** Cada columna de dinero del libro: ingresos y descuentos separados, tal como los pide el formato del MINTRAB. */
const COLUMNAS_DE_DINERO = sql.raw(`
      ${suma(['salario_ordinario'], ES_ORDINARIO)} as ordinario,
      ${suma(['salario_extraordinario'])} as extraordinario,
      ${suma(['salario_ordinario', 'comision'], SEPTIMO_Y_ASUETO)} as septimos_y_asuetos,
      ${suma(['vacaciones_gozadas', 'vacaciones_compensadas'])} as vacaciones,
      ${suma(['bonificacion_incentivo'])} as bonificacion_incentivo,
      ${suma(['aguinaldo'])} as aguinaldo, ${suma(['bono_14'])} as bono_14, ${suma(['indemnizacion'])} as indemnizacion,
      ${suma(['igss_laboral'])} as igss_laboral, ${suma(['isr'])} as isr,
      ${suma(['embargo_alimentos', 'embargo_judicial'])} as descuentos_judiciales,
      ${suma(['reintegro_de_descuento'])} as reintegro,
      ${suma(['anticipo', 'prestamo_de_tercero', 'condonacion_aplicada'])} as anticipos_y_prestamos,
      coalesce(sum(l.cantidad) filter (where co.clave_de_sistema in ('horas_extra', 'trabajo_en_descanso_o_asueto')), 0)::text as horas_extraordinarias`);

/**
 * Una fila por recibo con los datos de la persona, el tiempo, los ingresos y los descuentos del formato del libro de
 * salarios (CT arts. 61 a y 102; AM 124-2019). Lo que el formato agrupa («otras bonificaciones», «otros descuentos») lo
 * completa la aplicación con la resta contra el devengado y los descuentos del recibo.
 */
export function libroDeSalarios(filtro: FiltroDeReporte): Promise<FilaDeReporte[]> {
  return leerFilas(sql`
    select row_number() over (order by pl.hasta, te.nombre_mostrar, r.periodo_desde)::int as correlativo,
      ${NUMERO_DE_PLANILLA} as planilla, t.codigo, te.nombre_mostrar as trabajador, te.dpi, te.nit, t.sexo,
      case when t.fecha_de_nacimiento is null then null
        else date_part('year', age(r.periodo_hasta, t.fecha_de_nacimiento))::int end as edad,
      t.nacionalidad, case when t.afiliado_igss then t.numero_de_afiliacion end as afiliacion,
      c.nombre_del_puesto as puesto, rl.antiguedad_desde::text as fecha_de_ingreso, rl.fecha_de_fin::text as fecha_de_retiro,
      r.periodo_desde::text as periodo_desde, r.periodo_hasta::text as periodo_hasta, r.dias_pagados::text as dias_pagados,
      r.dias_laborados::text as dias_laborados, c.tipo_de_pago, c.jornada, c.horas_semanales::text as horas_semanales,
      td.contados::text as dias_contados, td.trabajados::text as dias_de_las_partes,
      (not td.unidades_sin_horas)::int as horas_conocidas, x.*, r.devengado, r.descuentos, r.neto
    from ${RECIBOS_Y_PLANILLAS} ${TRABAJADOR_Y_TERCERO}
    join planilla.condiciones c on c.id = r.condicion_id
    join planilla.relaciones_laborales rl on rl.id = r.relacion_id
    left join lateral (
      select ${COLUMNAS_DE_DINERO}
      from planilla.lineas_de_recibo l join planilla.conceptos co on co.id = l.concepto_id where l.recibo_id = r.id
    ) x on true
    left join lateral planilla.tiempo_trabajado_del_recibo(r.id) td on true
    where ${recibosVigentesEn('r.periodo_hasta', filtro)}
    order by pl.hasta, te.nombre_mostrar, r.periodo_desde`);
}
