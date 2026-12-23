-- PL-DIA-5a: funciones y disparadores de las tablas del día (`diseno-dia-de-la-cuadrilla.md` §7.8), permisos y auditoría
-- permanente. Todas las funciones ven toda la empresa: quien no ve una finca o un grupo no puede saltarse la regla.

-- §6.6: lo que cada persona ya tiene ese día, sin decir dónde. Los días suman lo anotado a mano, los repartos pagados por
-- tarea o sueldo y las partes de El día de la cuadrilla (lo trabajado o, si es más, los días que se le pagan). Las
-- novedades nacidas de un día no se cuentan otra vez. También las horas extra, para el tope de la jornada.
DROP FUNCTION planilla.registrado_en_la_fecha(uuid[], date, uuid);--> statement-breakpoint
CREATE FUNCTION planilla.registrado_en_la_fecha(trabajadores uuid[], dia date, sin_jornada uuid, sin_dia uuid)
RETURNS TABLE (trabajador_id uuid, dias numeric, horas_extra numeric)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  WITH pedida AS (SELECT nullif(current_setting('app.empresa_id', true), '')::uuid AS empresa_id),
  del_dia AS (
    SELECT a.id, a.trabajador_id, a.parte, a.dia_id
      FROM planilla.asistencias_del_dia a
      JOIN planilla.dias_de_cuadrilla d ON d.id = a.dia_id
     WHERE d.empresa_id = (SELECT empresa_id FROM pedida) AND d.fecha = dia AND d.estado = 'vigente'
       AND a.vigente AND a.trabajador_id = ANY (trabajadores)
  )
  SELECT registros.trabajador_id, sum(registros.dias), sum(registros.horas_extra)
    FROM (
      SELECT n.trabajador_id,
             CASE WHEN n.clase = 'dias' AND n.origen <> 'dia_de_cuadrilla' THEN n.cantidad ELSE 0 END AS dias,
             CASE WHEN n.clase = 'horas' THEN n.cantidad ELSE 0 END AS horas_extra
        FROM planilla.novedades n
       WHERE n.empresa_id = (SELECT empresa_id FROM pedida)
         AND n.trabajador_id = ANY (trabajadores)
         AND n.fecha = dia AND n.estado = 'vigente' AND n.clase IN ('dias', 'horas')
         AND (sin_jornada IS NULL OR n.documento_de_origen_id IS DISTINCT FROM sin_jornada)
         AND (sin_dia IS NULL OR n.asistencia_del_dia_id IS NULL
              OR n.asistencia_del_dia_id NOT IN (SELECT a.id FROM del_dia a WHERE a.dia_id = sin_dia))
      UNION ALL
      SELECT a.trabajador_id, a.jornales, 0
        FROM planilla.asistentes_de_jornada a
        JOIN planilla.jornadas_de_cuadrilla j ON j.id = a.jornada_id
       WHERE j.empresa_id = (SELECT empresa_id FROM pedida)
         AND a.trabajador_id = ANY (trabajadores)
         AND j.fecha = dia AND a.vigente AND a.se_paga_por IN ('tarea', 'sueldo')
         AND (sin_jornada IS NULL OR a.jornada_id IS DISTINCT FROM sin_jornada)
      UNION ALL
      SELECT a.trabajador_id,
             greatest(a.parte, coalesce((SELECT sum(n.cantidad) FROM planilla.novedades n
                                          WHERE n.asistencia_del_dia_id = a.id AND n.estado = 'vigente'
                                            AND n.clase = 'dias'), 0)),
             0
        FROM del_dia a
       WHERE sin_dia IS NULL OR a.dia_id IS DISTINCT FROM sin_dia
    ) registros
   GROUP BY registros.trabajador_id;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.registrado_en_la_fecha(uuid[], date, uuid, uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.registrado_en_la_fecha(uuid[], date, uuid, uuid) TO arrancar_app;--> statement-breakpoint

-- Cuántas personas vigentes tiene un día, se vean o no (§8.2).
CREATE FUNCTION planilla.personas_del_dia(dia uuid)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT count(*)::integer FROM planilla.asistencias_del_dia a
   WHERE a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND a.dia_id = dia AND a.vigente;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.personas_del_dia(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.personas_del_dia(uuid) TO arrancar_app;--> statement-breakpoint

-- La actividad de la labor de cada renglón, para el mínimo del cálculo (§4.4), aunque quien calcula no vea ese día.
CREATE FUNCTION planilla.actividades_de_las_asistencias(asistencias uuid[])
RETURNS TABLE (asistencia_id uuid, actividad text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT DISTINCT r.asistencia_id, l.actividad
    FROM planilla.renglones_del_dia r
    JOIN planilla.tarjetas_del_dia t ON t.id = r.tarjeta_id
    JOIN planilla.formas_de_labor f ON f.id = t.forma_de_labor_id
    JOIN planilla.labores l ON l.id = f.labor_id
   WHERE r.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND r.asistencia_id = ANY (asistencias) AND r.vigente;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.actividades_de_las_asistencias(uuid[]) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.actividades_de_las_asistencias(uuid[]) TO arrancar_app;--> statement-breakpoint

-- Los borradores viejos se borran cada día (§7.6; lo llama PL-DIA-21).
CREATE FUNCTION planilla.depurar_borradores_del_dia(dias integer)
RETURNS integer
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  WITH borrados AS (
    DELETE FROM planilla.borradores_del_dia b
     WHERE b.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       AND b.actualizado_en < now() - make_interval(days => dias)
    RETURNING 1
  )
  SELECT count(*)::integer FROM borrados;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.depurar_borradores_del_dia(integer) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.depurar_borradores_del_dia(integer) TO arrancar_app;--> statement-breakpoint

-- Las de «ya se usó» (§5.2 y §5.3) ya tienen dónde mirar.
CREATE OR REPLACE FUNCTION planilla.forma_de_labor_en_uso(forma uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT EXISTS (SELECT 1 FROM planilla.tarjetas_del_dia t
                  WHERE t.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
                    AND t.forma_de_labor_id = $1);
$$;--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.precio_de_labor_en_uso(precio uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT EXISTS (SELECT 1 FROM planilla.renglones_del_dia r
                  WHERE r.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
                    AND r.precio_de_labor_id = $1 AND r.vigente);
$$;--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.ultimo_dia_con_precio(forma uuid, localidad uuid)
RETURNS date
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT max(d.fecha)
    FROM planilla.renglones_del_dia r
    JOIN planilla.precios_de_labor p ON p.id = r.precio_de_labor_id
    JOIN planilla.dias_de_cuadrilla d ON d.id = r.dia_id
   WHERE r.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND p.forma_de_labor_id = $1 AND r.vigente AND d.estado = 'vigente'
     AND CASE WHEN $2 IS NULL THEN p.localidad_id IS NULL ELSE r.localidad_id = $2 END;
$$;--> statement-breakpoint

-- ¿La novedad está en una planilla que ya no cambia?
CREATE FUNCTION planilla.novedad_del_dia_cerrada(novedades uuid[])
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT EXISTS (SELECT 1 FROM planilla.novedades n
                   JOIN planilla.planillas p ON p.id = n.planilla_id
                  WHERE n.id = ANY (novedades) AND p.estado IN ('aprobada', 'pagada'));
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.novedad_del_dia_cerrada(uuid[]) FROM PUBLIC;--> statement-breakpoint

-- Lo anulado no revive; anular un día con algo ya pagado, tampoco.
CREATE FUNCTION planilla.proteger_dia_de_cuadrilla()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
BEGIN
  IF OLD.estado = 'anulado' THEN
    RAISE EXCEPTION USING ERRCODE = 'AR010', MESSAGE = 'dia_no_editable';
  END IF;
  IF NEW.estado = 'anulado' AND planilla.novedad_del_dia_cerrada(ARRAY(
       SELECT n.id FROM planilla.novedades n
         JOIN planilla.asistencias_del_dia a ON a.id = n.asistencia_del_dia_id
        WHERE a.dia_id = OLD.id AND n.estado = 'vigente')) THEN
    RAISE EXCEPTION USING ERRCODE = 'AR010', MESSAGE = 'dia_en_planilla_cerrada';
  END IF;
  RETURN NEW;
END $$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.proteger_dia_de_cuadrilla() FROM PUBLIC;--> statement-breakpoint
CREATE TRIGGER proteger_dia_de_cuadrilla BEFORE UPDATE ON planilla.dias_de_cuadrilla
  FOR EACH ROW EXECUTE FUNCTION planilla.proteger_dia_de_cuadrilla();--> statement-breakpoint

-- El detalle no vigente no revive, y nada de lo que ya paga una planilla cerrada cambia. El orden y el total escrito de una
-- tarjeta sí: no cambian lo que se paga.
CREATE FUNCTION planilla.proteger_detalle_del_dia()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  pagadas uuid[];
BEGIN
  IF NOT OLD.vigente THEN
    RAISE EXCEPTION USING ERRCODE = 'AR010', MESSAGE = 'dia_no_editable';
  END IF;
  IF TG_TABLE_NAME = 'asistencias_del_dia' THEN
    pagadas := ARRAY(SELECT n.id FROM planilla.novedades n
                      WHERE n.asistencia_del_dia_id = OLD.id AND n.estado = 'vigente');
  ELSIF TG_TABLE_NAME = 'tarjetas_del_dia' THEN
    IF NEW.vigente THEN RETURN NEW; END IF;
    pagadas := ARRAY(SELECT r.novedad_id FROM planilla.renglones_del_dia r
                      WHERE r.tarjeta_id = OLD.id AND r.vigente AND r.novedad_id IS NOT NULL);
  ELSE
    pagadas := ARRAY[OLD.novedad_id];
  END IF;
  IF planilla.novedad_del_dia_cerrada(pagadas) THEN
    RAISE EXCEPTION USING ERRCODE = 'AR010', MESSAGE = 'dia_en_planilla_cerrada';
  END IF;
  RETURN NEW;
END $$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.proteger_detalle_del_dia() FROM PUBLIC;--> statement-breakpoint
CREATE TRIGGER proteger_asistencia_del_dia BEFORE UPDATE ON planilla.asistencias_del_dia
  FOR EACH ROW EXECUTE FUNCTION planilla.proteger_detalle_del_dia();--> statement-breakpoint
CREATE TRIGGER proteger_tarjeta_del_dia BEFORE UPDATE ON planilla.tarjetas_del_dia
  FOR EACH ROW EXECUTE FUNCTION planilla.proteger_detalle_del_dia();--> statement-breakpoint
CREATE TRIGGER proteger_renglon_del_dia BEFORE UPDATE ON planilla.renglones_del_dia
  FOR EACH ROW EXECUTE FUNCTION planilla.proteger_detalle_del_dia();--> statement-breakpoint
CREATE TRIGGER proteger_revision_del_dia BEFORE UPDATE ON planilla.revisiones_del_dia
  FOR EACH ROW EXECUTE FUNCTION planilla.proteger_detalle_del_dia();--> statement-breakpoint

-- La revisión diferida de una asistencia: la última red contra lo que la RLS oculta. Cada renglón que debe pagarse tiene su
-- novedad con la fecha, la cantidad y el precio que le tocan; el que espera algo, no; y nada de lo no vigente paga.
CREATE FUNCTION planilla.verificar_asistencia_del_dia(asistencia uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  a record;
  descanso boolean;
  horas_en_revision boolean;
BEGIN
  SELECT x.*, d.fecha, d.estado AS estado_del_dia INTO a
    FROM planilla.asistencias_del_dia x JOIN planilla.dias_de_cuadrilla d ON d.id = x.dia_id
   WHERE x.id = asistencia;
  IF NOT FOUND THEN RETURN; END IF;

  IF EXISTS (SELECT 1 FROM planilla.revisiones_del_dia v
              WHERE v.asistencia_id = a.id AND v.vigente AND v.estado = 'atendida'
                AND NOT EXISTS (SELECT 1 FROM planilla.novedades n
                                 WHERE n.id = v.novedad_id AND n.estado = 'vigente'
                                   AND n.trabajador_id = a.trabajador_id
                                   AND (v.atencion <> 'pagada_aparte' OR n.clase = 'monto'))) THEN
    RAISE EXCEPTION USING ERRCODE = 'AR010', MESSAGE = 'revision_sin_su_pago';
  END IF;

  IF NOT a.vigente OR a.estado_del_dia <> 'vigente' THEN
    IF EXISTS (SELECT 1 FROM planilla.novedades n WHERE n.asistencia_del_dia_id = a.id AND n.estado = 'vigente') THEN
      RAISE EXCEPTION USING ERRCODE = 'AR010', MESSAGE = 'dia_sin_sus_novedades';
    END IF;
    RETURN;
  END IF;

  IF (SELECT coalesce(sum(r.parte), 0) FROM planilla.renglones_del_dia r
       WHERE r.asistencia_id = a.id AND r.vigente) > a.parte THEN
    RAISE EXCEPTION USING ERRCODE = 'AR010', MESSAGE = 'dia_no_cuadra';
  END IF;

  descanso := EXISTS (SELECT 1 FROM planilla.revisiones_del_dia v
                       WHERE v.asistencia_id = a.id AND v.vigente AND v.causa = 'descanso_o_asueto');
  horas_en_revision := EXISTS (SELECT 1 FROM planilla.revisiones_del_dia v
                                WHERE v.asistencia_id = a.id AND v.vigente AND v.causa <> 'descanso_o_asueto');

  IF EXISTS (
    SELECT 1
      FROM planilla.renglones_del_dia r
      JOIN planilla.tarjetas_del_dia t ON t.id = r.tarjeta_id
      JOIN planilla.formas_de_labor f ON f.id = t.forma_de_labor_id
      LEFT JOIN planilla.novedades n ON n.id = r.novedad_id AND n.estado = 'vigente'
        AND n.asistencia_del_dia_id = a.id AND n.fecha = a.fecha AND n.precio IS NOT DISTINCT FROM r.precio
     WHERE r.asistencia_id = a.id AND r.vigente
       AND (NOT t.vigente OR CASE
         WHEN r.precio_pendiente OR (r.forma = 'destajo' AND r.cantidad IS NULL) OR descanso
           THEN r.novedad_id IS NOT NULL
         WHEN a.con_sueldo AND NOT f.se_suma_al_dia AND r.forma <> 'hora'
           THEN r.novedad_id IS NOT NULL
         WHEN r.forma = 'destajo'
           THEN n.id IS NULL OR n.clase <> 'unidades' OR n.cantidad <> r.cantidad
         WHEN r.forma = 'dia'
           THEN n.id IS NULL OR n.clase <> 'dias' OR n.cantidad < (
             SELECT sum(o.parte) FROM planilla.renglones_del_dia o WHERE o.novedad_id = n.id AND o.vigente)
         ELSE (SELECT coalesce(sum(h.cantidad), 0) FROM planilla.novedades h
                WHERE h.asistencia_del_dia_id = a.id AND h.documento_de_origen_id = r.id AND h.estado = 'vigente'
                  AND h.clase = ANY (CASE WHEN a.con_sueldo THEN ARRAY['horas']
                                          ELSE ARRAY['horas', 'horas_ordinarias'] END))
              NOT BETWEEN (CASE WHEN horas_en_revision OR a.con_sueldo THEN 0 ELSE r.horas END) AND r.horas
       END)
  ) THEN
    RAISE EXCEPTION USING ERRCODE = 'AR010', MESSAGE = 'dia_sin_sus_novedades';
  END IF;
END $$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.verificar_asistencia_del_dia(uuid) FROM PUBLIC;--> statement-breakpoint

-- Una cuadrilla no tiene en la misma finca y fecha una jornada de PL-CU y un día. El candado hace que dos que anotan a la
-- vez se revisen una después de la otra.
CREATE FUNCTION planilla.exigir_un_solo_registro(empresa uuid, cuadrilla uuid, localidad uuid, dia date)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended(
    'planilla.dia:' || empresa::text || cuadrilla::text || localidad::text || dia::text, 0));
  IF EXISTS (SELECT 1 FROM planilla.dias_de_cuadrilla d
              WHERE d.cuadrilla_id = cuadrilla AND d.localidad_id = localidad AND d.fecha = dia AND d.estado = 'vigente')
     AND EXISTS (SELECT 1 FROM planilla.jornadas_de_cuadrilla j
                  WHERE j.cuadrilla_id = cuadrilla AND j.localidad_id = localidad AND j.fecha = dia
                    AND j.estado = 'vigente') THEN
    RAISE EXCEPTION USING ERRCODE = 'AR010', MESSAGE = 'cuadrilla_con_dos_registros';
  END IF;
END $$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.exigir_un_solo_registro(uuid, uuid, uuid, date) FROM PUBLIC;--> statement-breakpoint

CREATE FUNCTION planilla.verificar_dia_de_cuadrilla()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
BEGIN
  IF TG_TABLE_NAME IN ('dias_de_cuadrilla', 'jornadas_de_cuadrilla') THEN
    PERFORM planilla.exigir_un_solo_registro(NEW.empresa_id, NEW.cuadrilla_id, NEW.localidad_id, NEW.fecha);
    IF TG_TABLE_NAME = 'dias_de_cuadrilla' AND TG_OP = 'UPDATE' THEN
      PERFORM planilla.verificar_asistencia_del_dia(a.id) FROM planilla.asistencias_del_dia a WHERE a.dia_id = NEW.id;
    END IF;
  ELSIF TG_TABLE_NAME = 'asistencias_del_dia' THEN
    PERFORM planilla.verificar_asistencia_del_dia(NEW.id);
  ELSIF TG_TABLE_NAME = 'tarjetas_del_dia' THEN
    PERFORM planilla.verificar_asistencia_del_dia(r.asistencia_id)
       FROM planilla.renglones_del_dia r WHERE r.tarjeta_id = NEW.id;
  ELSIF TG_TABLE_NAME = 'novedades' THEN
    PERFORM planilla.verificar_asistencia_del_dia(x.id)
       FROM (SELECT NEW.asistencia_del_dia_id AS id
             UNION SELECT v.asistencia_id FROM planilla.revisiones_del_dia v WHERE v.novedad_id = NEW.id) x
      WHERE x.id IS NOT NULL;
  ELSE
    PERFORM planilla.verificar_asistencia_del_dia(NEW.asistencia_id);
  END IF;
  RETURN NULL;
END $$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.verificar_dia_de_cuadrilla() FROM PUBLIC;--> statement-breakpoint
CREATE CONSTRAINT TRIGGER verificar_dia AFTER INSERT OR UPDATE ON planilla.dias_de_cuadrilla
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION planilla.verificar_dia_de_cuadrilla();--> statement-breakpoint
CREATE CONSTRAINT TRIGGER verificar_dia_de_la_jornada AFTER INSERT OR UPDATE OF cuadrilla_id, localidad_id, fecha ON planilla.jornadas_de_cuadrilla
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION planilla.verificar_dia_de_cuadrilla();--> statement-breakpoint
CREATE CONSTRAINT TRIGGER verificar_asistencia AFTER INSERT OR UPDATE ON planilla.asistencias_del_dia
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION planilla.verificar_dia_de_cuadrilla();--> statement-breakpoint
CREATE CONSTRAINT TRIGGER verificar_tarjeta AFTER UPDATE ON planilla.tarjetas_del_dia
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION planilla.verificar_dia_de_cuadrilla();--> statement-breakpoint
CREATE CONSTRAINT TRIGGER verificar_renglon AFTER INSERT OR UPDATE ON planilla.renglones_del_dia
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION planilla.verificar_dia_de_cuadrilla();--> statement-breakpoint
CREATE CONSTRAINT TRIGGER verificar_revision AFTER INSERT OR UPDATE ON planilla.revisiones_del_dia
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION planilla.verificar_dia_de_cuadrilla();--> statement-breakpoint
CREATE CONSTRAINT TRIGGER verificar_novedad_del_dia AFTER UPDATE OF estado ON planilla.novedades
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION planilla.verificar_dia_de_cuadrilla();--> statement-breakpoint

-- Permisos del día, a quien ya hacía lo mismo con las jornadas de cuadrilla (§12.3). El par de `editar` no se arma
-- juntando dos roles.
INSERT INTO core.rol_permisos (rol_id, permiso)
SELECT base.rol_id, nuevo.permiso
  FROM core.rol_permisos base
  JOIN (VALUES ('planilla.jornadas-de-cuadrilla.ver', 'planilla.dias-de-cuadrilla.ver'),
               ('planilla.jornadas-de-cuadrilla.repartir', 'planilla.dias-de-cuadrilla.crear'),
               ('planilla.jornadas-de-cuadrilla.anular', 'planilla.dias-de-cuadrilla.anular')
       ) AS nuevo(viejo, permiso) ON nuevo.viejo = base.permiso
ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO core.usuario_permisos (usuario_id, cuenta_id, permiso)
SELECT base.usuario_id, base.cuenta_id, nuevo.permiso
  FROM core.usuario_permisos base
  JOIN (VALUES ('planilla.jornadas-de-cuadrilla.ver', 'planilla.dias-de-cuadrilla.ver'),
               ('planilla.jornadas-de-cuadrilla.repartir', 'planilla.dias-de-cuadrilla.crear'),
               ('planilla.jornadas-de-cuadrilla.anular', 'planilla.dias-de-cuadrilla.anular')
       ) AS nuevo(viejo, permiso) ON nuevo.viejo = base.permiso
ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO core.rol_permisos (rol_id, permiso)
SELECT rol_id, 'planilla.dias-de-cuadrilla.editar' FROM core.rol_permisos
 WHERE permiso IN ('planilla.jornadas-de-cuadrilla.repartir', 'planilla.jornadas-de-cuadrilla.anular')
 GROUP BY rol_id HAVING count(DISTINCT permiso) = 2
ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO core.usuario_permisos (usuario_id, cuenta_id, permiso)
SELECT usuario_id, cuenta_id, 'planilla.dias-de-cuadrilla.editar' FROM core.usuario_permisos
 WHERE permiso IN ('planilla.jornadas-de-cuadrilla.repartir', 'planilla.jornadas-de-cuadrilla.anular')
 GROUP BY usuario_id, cuenta_id HAVING count(DISTINCT permiso) = 2
ON CONFLICT DO NOTHING;--> statement-breakpoint

INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES ('planilla.dias-de-cuadrilla', 'Las correcciones del día prueban cómo se anotó lo que se pagó, mientras exista la empresa')
ON CONFLICT DO NOTHING;
