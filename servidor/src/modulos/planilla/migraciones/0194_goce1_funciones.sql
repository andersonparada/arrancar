-- GOCE-1a (docs/modulos/planes-2026-12-28/GOCE-DE-VACACIONES.md): el goce de vacaciones. Las funciones `security definer`
-- toman la empresa de `app.empresa_id`, nunca de un parámetro, y no tienen `execute` para `public`.
-- 1. Los goces vigentes de unas personas que tocan un rango, sin limitar por alcance de localidad y grupo.
CREATE FUNCTION planilla.goces_de_las_personas(trabajadores uuid[], desde date, hasta date)
RETURNS TABLE (trabajador_id uuid, novedad_id uuid, primer_dia date, ultimo_dia date, dias_habiles numeric, pago text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT n.trabajador_id, n.id, n.fecha, n.fecha + n.cantidad::integer - 1, n.dias_habiles, n.pago_de_vacaciones
    FROM planilla.novedades n
   WHERE n.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND n.trabajador_id = ANY (trabajadores)
     AND n.estado = 'vigente' AND n.motivo_de_ausencia = 'vacaciones'
     AND n.fecha <= hasta AND n.fecha + n.cantidad::integer - 1 >= desde
   ORDER BY n.fecha;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.goces_de_las_personas(uuid[], date, date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.goces_de_las_personas(uuid[], date, date) TO arrancar_app;--> statement-breakpoint
-- 2. Lo que ya hay anotado de una persona en un rango y no puede convivir con un goce: otro goce, una ausencia o trabajo
--    (novedades, El día de la cuadrilla y las jornadas de cuadrilla).
CREATE FUNCTION planilla.cruces_del_goce(trabajador uuid, desde date, hasta date)
RETURNS TABLE (fecha date, tipo text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  WITH pedida AS (SELECT nullif(current_setting('app.empresa_id', true), '')::uuid AS empresa_id)
  SELECT greatest(n.fecha, desde),
         CASE WHEN n.motivo_de_ausencia = 'vacaciones' THEN 'vacaciones' WHEN n.clase = 'ausencia' THEN 'ausencia' ELSE 'trabajo' END
    FROM planilla.novedades n
   WHERE n.empresa_id = (SELECT empresa_id FROM pedida) AND n.trabajador_id = trabajador AND n.estado = 'vigente'
     AND n.clase <> 'monto' AND n.fecha <= hasta
     AND n.fecha + CASE WHEN n.clase = 'ausencia' THEN greatest(ceil(n.cantidad)::integer, 1) - 1 ELSE 0 END >= desde
  UNION ALL
  SELECT d.fecha, 'trabajo'
    FROM planilla.asistencias_del_dia a
    JOIN planilla.dias_de_cuadrilla d ON d.id = a.dia_id
   WHERE d.empresa_id = (SELECT empresa_id FROM pedida) AND d.estado = 'vigente' AND a.vigente
     AND a.situacion = 'presente' AND a.trabajador_id = trabajador AND d.fecha BETWEEN desde AND hasta
  UNION ALL
  SELECT j.fecha, 'trabajo'
    FROM planilla.asistentes_de_jornada a
    JOIN planilla.jornadas_de_cuadrilla j ON j.id = a.jornada_id
   WHERE j.empresa_id = (SELECT empresa_id FROM pedida) AND j.estado = 'vigente' AND a.vigente
     AND a.trabajador_id = trabajador AND j.fecha BETWEEN desde AND hasta
   ORDER BY 1;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.cruces_del_goce(uuid, date, date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.cruces_del_goce(uuid, date, date) TO arrancar_app;--> statement-breakpoint
-- 3. El mismo cruce al revés: nadie anota trabajo ni otra ausencia sobre los días de un goce, por ningún camino.
CREATE FUNCTION planilla.esta_de_vacaciones(persona uuid, empresa uuid, desde date, hasta date)
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT EXISTS (SELECT 1 FROM planilla.novedades n
                  WHERE n.empresa_id = empresa AND n.trabajador_id = persona AND n.estado = 'vigente'
                    AND n.motivo_de_ausencia = 'vacaciones'
                    AND n.fecha <= hasta AND n.fecha + n.cantidad::integer - 1 >= desde);
$$;--> statement-breakpoint
CREATE FUNCTION planilla.proteger_goce_en_novedades()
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
    END IF;
  -- Un finiquito aprobado ya restó el goce del derecho: anularlo lo dejaría sin pagar y sin gozar.
  ELSIF OLD.motivo_de_ausencia = 'vacaciones' AND OLD.estado = 'vigente' AND NEW.estado = 'anulada' AND EXISTS (
    SELECT 1 FROM planilla.relaciones_laborales r
      JOIN planilla.recibos rc ON rc.relacion_id = r.id AND rc.vigente AND rc.tipo_de_planilla = 'finiquito'
      JOIN planilla.planillas p ON p.id = rc.planilla_id AND p.estado IN ('aprobada', 'pagada')
     WHERE r.empresa_id = OLD.empresa_id AND r.trabajador_id = OLD.trabajador_id
       AND r.fecha_de_inicio <= OLD.fecha AND (r.fecha_de_fin IS NULL OR r.fecha_de_fin >= OLD.fecha)) THEN
    RAISE EXCEPTION USING ERRCODE = 'AR010', MESSAGE = 'goce_con_finiquito';
  END IF;
  RETURN NEW;
END $$;--> statement-breakpoint
CREATE TRIGGER novedades_fuera_de_vacaciones BEFORE INSERT OR UPDATE OF estado ON planilla.novedades
FOR EACH ROW EXECUTE FUNCTION planilla.proteger_goce_en_novedades();--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.proteger_goce_en_novedades() FROM PUBLIC;--> statement-breakpoint
CREATE FUNCTION planilla.proteger_goce_en_la_cuadrilla()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  dia record;
BEGIN
  IF NOT NEW.vigente THEN RETURN NEW; END IF;
  IF TG_TABLE_NAME = 'asistencias_del_dia' THEN
    IF NEW.situacion <> 'presente' THEN RETURN NEW; END IF;
    SELECT d.fecha, d.empresa_id INTO dia FROM planilla.dias_de_cuadrilla d WHERE d.id = NEW.dia_id;
  ELSE
    SELECT j.fecha, j.empresa_id INTO dia FROM planilla.jornadas_de_cuadrilla j WHERE j.id = NEW.jornada_id;
  END IF;
  IF planilla.esta_de_vacaciones(NEW.trabajador_id, dia.empresa_id, dia.fecha, dia.fecha) THEN
    RAISE EXCEPTION USING ERRCODE = 'AR010', MESSAGE = 'fecha_en_vacaciones';
  END IF;
  RETURN NEW;
END $$;--> statement-breakpoint
CREATE TRIGGER asistencias_fuera_de_vacaciones BEFORE INSERT OR UPDATE OF situacion ON planilla.asistencias_del_dia
FOR EACH ROW EXECUTE FUNCTION planilla.proteger_goce_en_la_cuadrilla();--> statement-breakpoint
CREATE TRIGGER asistentes_fuera_de_vacaciones BEFORE INSERT ON planilla.asistentes_de_jornada
FOR EACH ROW EXECUTE FUNCTION planilla.proteger_goce_en_la_cuadrilla();--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.proteger_goce_en_la_cuadrilla() FROM PUBLIC;--> statement-breakpoint
-- 4. Las líneas de prestaciones para el finiquito dicen cuáles pagan un goce con fechas: sus días se cuentan desde el goce,
--    una sola vez. La función cambia lo que devuelve, así que se reemplaza entera.
DROP FUNCTION planilla.prestaciones_para_finiquito(uuid, uuid[]);--> statement-breakpoint
CREATE FUNCTION planilla.prestaciones_para_finiquito(planilla uuid, trabajadores uuid[])
RETURNS TABLE (trabajador_id uuid, naturaleza text, periodo_de_prestacion date, periodo_hasta date, monto numeric, cantidad numeric, origen text, relacion_id uuid, cuenta_para uuid, de_un_goce boolean)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT rc.trabajador_id, l.naturaleza, l.periodo_de_prestacion, rc.periodo_hasta, l.monto,
         CASE WHEN l.naturaleza = 'vacaciones_compensadas'
              THEN coalesce((SELECT (c.parametros->>'diasPagados')::numeric FROM planilla.computos_de_finiquito c
                              WHERE c.recibo_id = rc.id AND c.prestacion = 'vacaciones'), 0)
              ELSE l.cantidad END,
         l.origen, rc.relacion_id,
         -- Una línea sin período (un concepto fijo antiguo) paga el que ya había empezado al terminar su recibo (§26.6).
         CASE WHEN l.naturaleza IN ('aguinaldo', 'bono_14') THEN planilla.relacion_que_recibe_lo_posterior(rc.relacion_id,
           coalesce(l.periodo_de_prestacion, CASE l.naturaleza
             WHEN 'bono_14' THEN (date_trunc('year', rc.periodo_hasta - interval '6 months') + interval '6 months')::date
             ELSE (date_trunc('year', rc.periodo_hasta - interval '11 months') + interval '11 months')::date END)) END,
         EXISTS (SELECT 1 FROM planilla.novedades n WHERE n.id = l.novedad_id AND n.motivo_de_ausencia = 'vacaciones')
    FROM planilla.lineas_de_recibo l
    JOIN planilla.recibos rc ON rc.id = l.recibo_id
    JOIN planilla.planillas p ON p.id = rc.planilla_id
   WHERE rc.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND rc.trabajador_id = ANY (trabajadores)
     AND rc.planilla_id <> planilla
     AND rc.vigente
     AND p.estado IN ('aprobada', 'pagada')
     AND l.naturaleza IN ('aguinaldo', 'bono_14', 'vacaciones_gozadas', 'vacaciones_compensadas', 'provision_aguinaldo', 'provision_bono_14', 'provision_vacaciones');
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.prestaciones_para_finiquito(uuid, uuid[]) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.prestaciones_para_finiquito(uuid, uuid[]) TO arrancar_app;--> statement-breakpoint
-- 5. El historial trae también los recibos de vacaciones y lo gozado de cada recibo: está en la base ordinaria y no en la
--    de vacaciones, así que sin restarlo lo extraordinario saldría negativo.
DROP FUNCTION planilla.historial_para_finiquito(uuid, uuid[]);--> statement-breakpoint
CREATE FUNCTION planilla.historial_para_finiquito(planilla uuid, trabajadores uuid[])
RETURNS TABLE (trabajador_id uuid, relacion_id uuid, periodo_desde date, periodo_hasta date, base_ordinaria numeric,
  base_vacaciones numeric, tramos_cubiertos jsonb, gozado numeric)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT rc.trabajador_id, rc.relacion_id, rc.periodo_desde, rc.periodo_hasta, rc.base_ordinaria, rc.base_vacaciones,
         rc.tramos_cubiertos,
         coalesce((SELECT sum(l.monto) FROM planilla.lineas_de_recibo l
                    WHERE l.recibo_id = rc.id AND l.naturaleza = 'vacaciones_gozadas'), 0)
    FROM planilla.recibos rc
    JOIN planilla.planillas p ON p.id = rc.planilla_id
   WHERE rc.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND rc.trabajador_id = ANY (trabajadores)
     AND rc.planilla_id <> planilla
     AND rc.vigente
     AND p.estado IN ('aprobada', 'pagada')
     AND rc.tipo_de_planilla IN ('ordinaria', 'complementaria', 'vacaciones');
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.historial_para_finiquito(uuid, uuid[]) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.historial_para_finiquito(uuid, uuid[]) TO arrancar_app;--> statement-breakpoint
-- 6. De los goces, solo el que se paga en planilla y no está aprobado detiene el finiquito.
CREATE OR REPLACE FUNCTION planilla.pendientes_para_finiquito(planilla uuid, grupo uuid, trabajadores uuid[], fines date[])
RETURNS TABLE (trabajador_id uuid, novedades_pendientes integer, recibos_sin_aprobar integer, ordinaria_sin_aprobar boolean)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT t.trabajador_id,
         (SELECT count(*)::integer FROM planilla.novedades n
           WHERE n.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
             AND n.trabajador_id = t.trabajador_id AND n.estado = 'vigente' AND n.clase <> 'monto' AND n.fecha <= t.fin
             AND coalesce(n.pago_de_vacaciones, 'planilla') = 'planilla'
             AND (n.planilla_id IS NULL OR NOT EXISTS (
                   SELECT 1 FROM planilla.planillas pn WHERE pn.id = n.planilla_id AND pn.estado IN ('aprobada', 'pagada')))),
         (SELECT count(*)::integer FROM planilla.recibos rc JOIN planilla.planillas pr ON pr.id = rc.planilla_id
           WHERE rc.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
             AND rc.trabajador_id = t.trabajador_id AND rc.planilla_id <> planilla AND rc.vigente
             AND pr.estado IN ('borrador', 'calculada')),
         NOT EXISTS (SELECT 1 FROM planilla.planillas po
                      WHERE po.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
                        AND po.grupo_de_pago_id = grupo AND po.tipo = 'ordinaria' AND po.estado IN ('aprobada', 'pagada')
                        AND t.fin BETWEEN po.desde AND po.hasta)
    FROM unnest(trabajadores, fines) AS t(trabajador_id, fin);
$$;--> statement-breakpoint
-- 7. Un goce no mete a nadie en una complementaria.
CREATE OR REPLACE FUNCTION planilla.personas_del_periodo(grupo uuid, desde date, hasta date, planilla uuid, complementaria boolean)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT count(DISTINCT r.trabajador_id)::integer
    FROM planilla.condiciones c
    JOIN planilla.relaciones_laborales r ON r.id = c.relacion_id
   WHERE c.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND c.grupo_de_pago_id = grupo
     AND c.vigente_desde <= hasta
     AND (c.vigente_hasta IS NULL OR c.vigente_hasta >= desde)
     AND r.fecha_de_inicio <= hasta
     AND (r.fecha_de_fin IS NULL OR r.fecha_de_fin >= desde)
     AND greatest(c.vigente_desde, r.fecha_de_inicio, desde)
         <= least(coalesce(c.vigente_hasta, date '9999-12-31'), coalesce(r.fecha_de_fin, date '9999-12-31'), hasta)
     AND (NOT complementaria OR EXISTS (
           SELECT 1 FROM planilla.novedades n
            WHERE n.trabajador_id = r.trabajador_id
              AND n.empresa_id = c.empresa_id
              AND n.estado = 'vigente'
              AND n.motivo_de_ausencia IS DISTINCT FROM 'vacaciones'
              AND n.grupo_de_pago_id = grupo
              AND n.fecha BETWEEN desde AND hasta
              AND (n.planilla_id IS NULL OR n.planilla_id = planilla)));
$$;
