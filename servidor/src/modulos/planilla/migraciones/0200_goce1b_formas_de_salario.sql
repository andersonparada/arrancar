-- GOCE-1b: la base ya no decide qué salario baja con un goce: devuelve las formas que pagó la ordinaria y las clasifica
-- `rebajaPorGoce`, la misma del motor. `security definer`: la empresa sale de `app.empresa_id`, sin `execute` para `public`.
-- 1. Cambia el tipo que devuelve: se borra y se vuelve a crear con sus permisos.
DROP FUNCTION planilla.ordinarias_del_goce(uuid, date, date);--> statement-breakpoint
CREATE FUNCTION planilla.ordinarias_del_goce(trabajador uuid, desde date, hasta date)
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
           CASE WHEN s.toca AND s.origen = 'condicion' AND s.naturaleza = 'salario_ordinario'
                THEN s.forma_de_calculo || ':' || s.proporcional END AS salario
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
REVOKE EXECUTE ON FUNCTION planilla.ordinarias_del_goce(uuid, date, date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.ordinarias_del_goce(uuid, date, date) TO arrancar_app;--> statement-breakpoint
-- 2. ¿Un finiquito aprobado ya restó las vacaciones de esa fecha? El de la relación que la cubre o el de una posterior que
-- conserva su antigüedad.
CREATE FUNCTION planilla.goce_ya_liquidado(trabajador uuid, dia date)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
      FROM planilla.relaciones_laborales r
      JOIN planilla.relaciones_laborales f ON f.empresa_id = r.empresa_id AND f.trabajador_id = r.trabajador_id
       AND f.fecha_de_inicio >= r.fecha_de_inicio AND f.antiguedad_desde <= dia
      JOIN planilla.recibos rc ON rc.relacion_id = f.id AND rc.vigente AND rc.tipo_de_planilla = 'finiquito'
      JOIN planilla.planillas p ON p.id = rc.planilla_id AND p.estado IN ('aprobada', 'pagada')
     WHERE r.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       AND r.trabajador_id = trabajador
       AND r.fecha_de_inicio <= dia AND (r.fecha_de_fin IS NULL OR r.fecha_de_fin >= dia)
  );
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.goce_ya_liquidado(uuid, date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.goce_ya_liquidado(uuid, date) TO arrancar_app;--> statement-breakpoint
-- 3. El disparador del goce pregunta lo mismo.
CREATE OR REPLACE FUNCTION planilla.proteger_goce_en_novedades()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  hasta date;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.clase <> 'monto' AND NEW.estado = 'vigente' THEN
      hasta := NEW.fecha + CASE WHEN NEW.clase = 'ausencia' THEN greatest(ceil(NEW.cantidad)::integer, 1) - 1 ELSE 0 END;
      IF planilla.esta_de_vacaciones(NEW.trabajador_id, NEW.empresa_id, NEW.fecha, hasta) THEN
        RAISE EXCEPTION USING ERRCODE = 'AR010', MESSAGE = 'fecha_en_vacaciones';
      END IF;
      IF NEW.motivo_de_ausencia = 'vacaciones'
         AND planilla.goce_ya_liquidado(NEW.trabajador_id, NEW.fecha) THEN
        RAISE EXCEPTION USING ERRCODE = 'AR010', MESSAGE = 'goce_tras_finiquito';
      END IF;
    END IF;
  -- Un finiquito aprobado ya restó el goce del derecho: anularlo lo dejaría sin pagar y sin gozar.
  ELSIF OLD.motivo_de_ausencia = 'vacaciones' AND OLD.estado = 'vigente' AND NEW.estado = 'anulada'
        AND planilla.goce_ya_liquidado(OLD.trabajador_id, OLD.fecha) THEN
    RAISE EXCEPTION USING ERRCODE = 'AR010', MESSAGE = 'goce_con_finiquito';
  END IF;
  RETURN NEW;
END $$;
