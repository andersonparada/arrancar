-- GOCE-1b: lo que una ordinaria ya pagó de los días de un goce (séptimo, asueto, sueldo fijo del mixto) y qué ordinaria
-- aprobada saltó los días de un goce. `security definer`: la empresa sale de `app.empresa_id`, sin `execute` para `public`.
-- 1. Las ordinarias y complementarias que abarcan esos días (`cubre`) o ya pagaron algo de ellos.
DROP FUNCTION planilla.ordinarias_del_goce(uuid, date, date);--> statement-breakpoint
CREATE FUNCTION planilla.ordinarias_del_goce(trabajador uuid, desde date, hasta date)
RETURNS TABLE (numero integer, estado text, cubre boolean, descansos date[], semanas_de_asueto date[], sueldo_fijo boolean)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  WITH suyas AS (
    SELECT p.numero, p.estado,
           rc.periodo_desde <= ordinarias_del_goce.hasta AND rc.periodo_hasta >= ordinarias_del_goce.desde
             AND (p.tipo = 'ordinaria' OR p.estado = 'calculada') AS toca,
           l.origen, l.naturaleza, l.semana_desde, l.valor, c.clave_de_sistema, c.forma_de_calculo, c.proporcional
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
           s.toca AND s.origen = 'condicion' AND s.naturaleza = 'salario_ordinario'
             AND s.forma_de_calculo = 'monto_fijo' AND NOT s.proporcional AS fijo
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
         coalesce(bool_or(fijo), false)
    FROM pagado
   GROUP BY numero, estado
  HAVING bool_or(toca) OR count(descanso) > 0 OR count(asueto) > 0
   ORDER BY 1;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.ordinarias_del_goce(uuid, date, date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.ordinarias_del_goce(uuid, date, date) TO arrancar_app;--> statement-breakpoint
-- 2. La ordinaria aprobada después de registrar el goce calculó sin sus días: anularlo los dejaría sin pagar.
CREATE FUNCTION planilla.ordinaria_que_salto_el_goce(novedad uuid)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT min(p.numero)
    FROM planilla.novedades n
    JOIN planilla.recibos rc ON rc.empresa_id = n.empresa_id AND rc.trabajador_id = n.trabajador_id AND rc.vigente
     AND rc.periodo_desde <= n.fecha + n.cantidad::integer - 1 AND rc.periodo_hasta >= n.fecha
    JOIN planilla.planillas p ON p.id = rc.planilla_id AND p.tipo = 'ordinaria'
     AND p.estado IN ('aprobada', 'pagada') AND p.aprobada_en > n.creado_en
   WHERE n.id = novedad
     AND n.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND n.motivo_de_ausencia = 'vacaciones' AND n.pago_de_vacaciones <> 'con_su_sueldo';
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.ordinaria_que_salto_el_goce(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.ordinaria_que_salto_el_goce(uuid) TO arrancar_app;
