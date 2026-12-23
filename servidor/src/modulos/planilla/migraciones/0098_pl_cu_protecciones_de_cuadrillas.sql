-- PL-CU (§39): las planillas de esos grupos que cubren el día, bloqueadas para compartir. Quien anota o reparte una jornada
-- espera a quien está calculando o aprobando, y ve su estado final aunque no vea la planilla.
CREATE FUNCTION planilla.planillas_de_la_fecha(grupos uuid[], dia date)
RETURNS TABLE (planilla_id uuid, grupo_de_pago_id uuid, numero integer, anio smallint, estado text)
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT p.id, p.grupo_de_pago_id, p.numero, p.anio, p.estado
    FROM planilla.planillas p
   WHERE p.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND p.grupo_de_pago_id = ANY (grupos)
     AND p.tipo <> 'finiquito'
     AND p.estado <> 'anulada'
     AND dia BETWEEN p.desde AND p.hasta
   ORDER BY p.id
     FOR SHARE;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.planillas_de_la_fecha(uuid[], date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.planillas_de_la_fecha(uuid[], date) TO arrancar_app;--> statement-breakpoint

-- Lo que la planilla todavía no paga: jornadas de su grupo sin repartir (del período o anteriores) y repartos que el cálculo
-- no tomó, o que cambiaron después de calcular.
CREATE FUNCTION planilla.jornadas_pendientes_de_la_planilla(planilla uuid)
RETURNS TABLE (jornada_id uuid, cuadrilla text, fecha date, personas integer, pendiente text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  WITH pedida AS (
    SELECT p.id, p.empresa_id, p.grupo_de_pago_id, p.desde, p.hasta
      FROM planilla.planillas p
     WHERE p.id = planilla
       AND p.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
  )
  SELECT j.id, c.nombre, j.fecha, j.personas::integer,
         CASE WHEN j.fecha < p.desde THEN 'sin_repartir_anterior' ELSE 'sin_repartir' END
    FROM pedida p
    JOIN planilla.jornadas_de_cuadrilla j ON j.grupo_de_pago_id = p.grupo_de_pago_id AND j.empresa_id = p.empresa_id
    JOIN planilla.cuadrillas c ON c.id = j.cuadrilla_id
   WHERE j.fecha <= p.hasta
     AND j.clase = 'propia'
     AND j.estado = 'vigente'
     AND j.repartida_en IS NULL
  UNION ALL
  SELECT j.id, c.nombre, j.fecha, count(DISTINCT n.trabajador_id)::integer, 'sin_calcular'
    FROM pedida p
    JOIN planilla.novedades n ON n.empresa_id = p.empresa_id AND n.origen = 'cuadrilla'
     AND ((n.estado = 'vigente' AND n.planilla_id IS NULL
           AND n.grupo_de_pago_id = p.grupo_de_pago_id AND n.fecha BETWEEN p.desde AND p.hasta)
          OR (n.estado = 'anulada' AND n.planilla_id = p.id))
    JOIN planilla.jornadas_de_cuadrilla j ON j.id = n.documento_de_origen_id
    JOIN planilla.cuadrillas c ON c.id = j.cuadrilla_id
   GROUP BY j.id, c.nombre, j.fecha
   ORDER BY 3, 2, 1;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.jornadas_pendientes_de_la_planilla(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.jornadas_pendientes_de_la_planilla(uuid) TO arrancar_app;--> statement-breakpoint

-- Quiénes repartieron las jornadas que la planilla paga (también un reparto ya reemplazado), con cuántas personas y altas.
CREATE FUNCTION planilla.repartos_de_la_planilla(planilla uuid)
RETURNS TABLE (jornada_id uuid, cuadrilla text, fecha date, usuario_id uuid, en timestamptz, personas integer, altas integer)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  WITH tomadas AS (
    SELECT n.documento_de_origen_id AS jornada_id,
           count(DISTINCT n.trabajador_id)::integer AS personas,
           (count(DISTINCT n.trabajador_id) FILTER (WHERE a.alta_en_el_reparto))::integer AS altas
      FROM planilla.novedades n
      JOIN planilla.asistentes_de_jornada a ON a.id = n.asistente_id
     WHERE n.planilla_id = planilla
       AND n.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       AND n.origen = 'cuadrilla'
       AND n.estado = 'vigente'
     GROUP BY n.documento_de_origen_id
  )
  SELECT j.id, c.nombre, j.fecha, q.creado_por, max(q.creado_en), t.personas, t.altas
    FROM tomadas t
    JOIN planilla.jornadas_de_cuadrilla j ON j.id = t.jornada_id
    JOIN planilla.cuadrillas c ON c.id = j.cuadrilla_id
    JOIN planilla.asistentes_de_jornada q ON q.jornada_id = j.id AND q.creado_por IS NOT NULL
   GROUP BY j.id, c.nombre, j.fecha, q.creado_por, t.personas, t.altas
   ORDER BY j.fecha, c.nombre, j.id, q.creado_por;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.repartos_de_la_planilla(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.repartos_de_la_planilla(uuid) TO arrancar_app;--> statement-breakpoint

-- En qué está el pago de cada jornada: libre, tomada por una planilla calculada o cerrada (aprobada o pagada).
CREATE FUNCTION planilla.repartos_en_planilla(jornadas uuid[])
RETURNS TABLE (jornada_id uuid, estado text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT j.id,
         CASE WHEN bool_or(p.estado IN ('aprobada', 'pagada')) THEN 'cerrada'
              WHEN bool_or(p.estado = 'calculada') THEN 'calculada'
              ELSE 'libre' END
    FROM planilla.jornadas_de_cuadrilla j
    LEFT JOIN planilla.novedades n ON n.empresa_id = j.empresa_id AND n.modulo_de_origen = 'planilla'
          AND n.documento_de_origen_id = j.id AND n.origen = 'cuadrilla' AND n.estado = 'vigente'
    LEFT JOIN planilla.planillas p ON p.id = n.planilla_id
   WHERE j.id = ANY (jornadas)
     AND j.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
   GROUP BY j.id;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.repartos_en_planilla(uuid[]) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.repartos_en_planilla(uuid[]) TO arrancar_app;--> statement-breakpoint

-- Una jornada anulada no cambia; una que ya pagó una planilla aprobada solo admite observaciones.
CREATE FUNCTION planilla.proteger_jornada_de_cuadrilla()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
DECLARE
  libres text[] := ARRAY['observaciones', 'actualizado_en', 'actualizado_por'];
BEGIN
  IF OLD.estado = 'anulada' THEN
    RAISE EXCEPTION 'jornada_anulada' USING ERRCODE = 'AR010';
  END IF;
  IF (to_jsonb(NEW) - libres) = (to_jsonb(OLD) - libres) THEN RETURN NEW; END IF;
  IF EXISTS (
       SELECT 1 FROM planilla.novedades n JOIN planilla.planillas p ON p.id = n.planilla_id
        WHERE n.empresa_id = OLD.empresa_id AND n.modulo_de_origen = 'planilla' AND n.documento_de_origen_id = OLD.id
          AND n.origen = 'cuadrilla' AND n.estado = 'vigente' AND p.estado IN ('aprobada', 'pagada')) THEN
    RAISE EXCEPTION 'jornada_en_planilla_cerrada' USING ERRCODE = 'AR010';
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.proteger_jornada_de_cuadrilla() FROM PUBLIC;--> statement-breakpoint
CREATE TRIGGER proteger_jornada_de_cuadrilla BEFORE UPDATE ON "planilla"."jornadas_de_cuadrilla"
  FOR EACH ROW EXECUTE FUNCTION planilla.proteger_jornada_de_cuadrilla();--> statement-breakpoint

-- Un asistente reemplazado no revive, y el de una planilla aprobada no cambia.
CREATE FUNCTION planilla.proteger_asistente_de_jornada()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
BEGIN
  IF NOT OLD.vigente THEN
    RAISE EXCEPTION 'reparto_no_editable' USING ERRCODE = 'AR010';
  END IF;
  IF EXISTS (
       SELECT 1 FROM planilla.novedades n JOIN planilla.planillas p ON p.id = n.planilla_id
        WHERE n.asistente_id = OLD.id AND n.estado = 'vigente' AND p.estado IN ('aprobada', 'pagada')) THEN
    RAISE EXCEPTION 'jornada_en_planilla_cerrada' USING ERRCODE = 'AR010';
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.proteger_asistente_de_jornada() FROM PUBLIC;--> statement-breakpoint
CREATE TRIGGER proteger_asistente_de_jornada BEFORE UPDATE ON "planilla"."asistentes_de_jornada"
  FOR EACH ROW EXECUTE FUNCTION planilla.proteger_asistente_de_jornada();--> statement-breakpoint

-- Al confirmar la transacción, el reparto cuadra con la jornada y cada persona tiene exactamente las novedades que le tocan.
-- Es una revisión diferida: dentro de la transacción se puede pasar por estados intermedios.
CREATE FUNCTION planilla.verificar_reparto_de_jornada()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
DECLARE
  revisada uuid;
  un_asistente uuid;
  jornada planilla.jornadas_de_cuadrilla%ROWTYPE;
  presentes integer;
  suma_de_jornales numeric;
  suma_de_unidades numeric;
BEGIN
  IF TG_TABLE_NAME = 'jornadas_de_cuadrilla' THEN
    revisada := NEW.id;
  ELSIF TG_TABLE_NAME = 'asistentes_de_jornada' THEN
    revisada := NEW.jornada_id;
    un_asistente := NEW.id;
  ELSE
    revisada := NEW.documento_de_origen_id;
    un_asistente := NEW.asistente_id;
  END IF;
  SELECT * INTO jornada FROM planilla.jornadas_de_cuadrilla j WHERE j.id = revisada;
  IF NOT FOUND THEN RETURN NULL; END IF;

  IF TG_TABLE_NAME <> 'novedades' THEN
    SELECT count(*), coalesce(sum(a.jornales), 0), coalesce(sum(a.unidades), 0)
      INTO presentes, suma_de_jornales, suma_de_unidades
      FROM planilla.asistentes_de_jornada a
     WHERE a.jornada_id = revisada AND a.vigente;
    IF jornada.estado = 'anulada' OR jornada.repartida_en IS NULL THEN
      IF presentes > 0 THEN RAISE EXCEPTION 'reparto_no_cuadra' USING ERRCODE = 'AR010'; END IF;
    ELSIF presentes <> jornada.personas OR suma_de_jornales <> jornada.jornales
       OR suma_de_unidades <> coalesce(jornada.unidades, 0) THEN
      RAISE EXCEPTION 'reparto_no_cuadra' USING ERRCODE = 'AR010';
    END IF;
  END IF;

  IF EXISTS (
       SELECT 1 FROM planilla.asistentes_de_jornada a JOIN planilla.novedades n ON n.asistente_id = a.id
        WHERE a.jornada_id = revisada AND (un_asistente IS NULL OR a.id = un_asistente)
          AND NOT a.vigente AND n.estado = 'vigente') THEN
    RAISE EXCEPTION 'reparto_fuera_de_alcance' USING ERRCODE = 'AR010';
  END IF;
  IF EXISTS (
       SELECT 1 FROM planilla.asistentes_de_jornada a
         LEFT JOIN planilla.novedades n ON n.asistente_id = a.id AND n.estado = 'vigente'
        WHERE a.jornada_id = revisada AND (un_asistente IS NULL OR a.id = un_asistente) AND a.vigente
        GROUP BY a.id
       HAVING count(n.id) FILTER (WHERE n.clase = 'dias') <> (a.se_paga_por IN ('dia', 'dia_y_tarea'))::integer
           OR count(n.id) FILTER (WHERE n.clase = 'unidades') <> (a.se_paga_por IN ('tarea', 'dia_y_tarea'))::integer
           OR bool_or(n.fecha <> jornada.fecha
                OR (n.clase = 'dias' AND n.cantidad <> a.jornales)
                OR (n.clase = 'unidades' AND (n.cantidad <> a.unidades OR n.concepto_id <> jornada.concepto_de_unidades_id)))) THEN
    RAISE EXCEPTION 'reparto_sin_sus_novedades' USING ERRCODE = 'AR010';
  END IF;
  RETURN NULL;
END;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.verificar_reparto_de_jornada() FROM PUBLIC;--> statement-breakpoint
CREATE CONSTRAINT TRIGGER verificar_reparto_de_jornada AFTER INSERT OR UPDATE OF "estado", "repartida_en" ON "planilla"."jornadas_de_cuadrilla"
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN (NEW.clase = 'propia')
  EXECUTE FUNCTION planilla.verificar_reparto_de_jornada();--> statement-breakpoint
CREATE CONSTRAINT TRIGGER verificar_reparto_de_jornada AFTER INSERT OR UPDATE OF "vigente" ON "planilla"."asistentes_de_jornada"
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW
  EXECUTE FUNCTION planilla.verificar_reparto_de_jornada();--> statement-breakpoint
CREATE CONSTRAINT TRIGGER verificar_reparto_de_jornada
  AFTER INSERT OR UPDATE OF "estado", "fecha", "clase", "concepto_id", "cantidad", "origen", "documento_de_origen_id", "asistente_id" ON "planilla"."novedades"
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN (NEW.origen = 'cuadrilla')
  EXECUTE FUNCTION planilla.verificar_reparto_de_jornada();--> statement-breakpoint

-- Lo auditado de las cuadrillas y de sus jornadas no se depura mientras exista la empresa.
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES
  ('planilla.cuadrillas', 'Con quién y en qué condiciones trabajó cada cuadrilla sustenta quién responde como patrono, mientras exista la empresa (Código de Trabajo, arts. 4 y 5)'),
  ('planilla.jornadas-de-cuadrilla', 'Quién trabajó cada día, cuánto hizo y quién lo repartió sustenta lo pagado, mientras exista la empresa (Código de Trabajo, arts. 61 y 102)')
ON CONFLICT DO NOTHING;
