-- GOCE-R: una línea ajustada a mano cuenta como la que era antes del ajuste, sea cual sea su forma: la de la condición (también
-- con cantidad fija, que la condición puede haber dejado de traer) ya pagó sus días; la del permiso con goce (`sistema`), no.
-- Las ajustadas sin origen anterior guardado cuentan como de la condición. Misma firma: `create or replace` conserva los
-- permisos (sin `execute` para `public`).
CREATE OR REPLACE FUNCTION planilla.ordinarias_del_goce(trabajador uuid, desde date, hasta date)
RETURNS TABLE (numero integer, estado text, cubre boolean, descansos date[], semanas_de_asueto date[], salarios text[])
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  WITH suyas AS (
    SELECT p.numero, p.estado,
           rc.periodo_desde <= ordinarias_del_goce.hasta AND rc.periodo_hasta >= ordinarias_del_goce.desde
             AND (p.tipo = 'ordinaria' OR p.estado = 'calculada') AS toca,
           l.origen, l.origen_antes_del_ajuste, l.naturaleza, l.novedad_id, l.semana_desde, l.valor, c.clave_de_sistema, c.forma_de_calculo, c.proporcional
      FROM planilla.recibos rc
      JOIN planilla.planillas p ON p.id = rc.planilla_id
      LEFT JOIN planilla.lineas_de_recibo l ON l.recibo_id = rc.id AND l.monto > 0
      LEFT JOIN planilla.conceptos c ON c.id = l.concepto_id
     WHERE rc.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       AND rc.trabajador_id = trabajador
       AND rc.vigente
       AND p.tipo IN ('ordinaria', 'complementaria') AND p.estado IN ('calculada', 'aprobada', 'pagada')
  ), pagado AS (
    SELECT s.numero, s.estado, s.toca,
           d.dia::date AS descanso,
           CASE WHEN s.clave_de_sistema = 'asueto_pagado'
                 AND s.semana_desde BETWEEN ordinarias_del_goce.desde - 6 AND ordinarias_del_goce.hasta
                THEN s.semana_desde END AS asueto,
           CASE WHEN s.toca
                 AND (s.origen = 'condicion'
                      OR (s.origen = 'ajuste_manual' AND s.novedad_id IS NULL
                          AND coalesce(s.origen_antes_del_ajuste, 'condicion') = 'condicion'))
                THEN s.naturaleza || ':' || s.forma_de_calculo || ':' || s.proporcional END AS salario
      FROM suyas s
      -- El descanso de la semana: desde el día que sigue a los que se trabajan (el divisor del séptimo) hasta el séptimo.
      LEFT JOIN LATERAL generate_series(
             (s.semana_desde + coalesce(s.valor, 6)::integer)::timestamp, (s.semana_desde + 6)::timestamp, interval '1 day'
           ) AS d(dia)
        ON s.clave_de_sistema = 'septimo_dia'
       AND d.dia::date BETWEEN ordinarias_del_goce.desde AND ordinarias_del_goce.hasta
  )
  SELECT numero, estado,
         coalesce(bool_or(toca), false),
         array_remove(array_agg(DISTINCT descanso), NULL),
         array_remove(array_agg(DISTINCT asueto), NULL),
         array_remove(array_agg(DISTINCT salario), NULL)
    FROM pagado
   GROUP BY numero, estado
  HAVING bool_or(toca) OR count(descanso) > 0 OR count(asueto) > 0
   ORDER BY 1;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.ordinarias_del_goce(uuid, date, date) FROM PUBLIC;
