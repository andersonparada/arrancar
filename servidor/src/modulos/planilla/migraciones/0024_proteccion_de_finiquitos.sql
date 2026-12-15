-- PL-FT (docs/modulos/diseno-planilla.md §23.4 y §23.7): lo que Drizzle no expresa de la liquidación de fin de relación.
-- Corre como el dueño de la base. Las funciones son `security definer` y devuelven solo números por persona: quien calcula un
-- finiquito necesita el historial completo de la persona aunque no vea todas sus localidades o grupos (la empresa sale de
-- `app.empresa_id`, nunca de un parámetro). El SQLSTATE `AR010` lo traduce `errores-de-protecciones.ts`.

-- Los cómputos de un recibo de una planilla aprobada, pagada o anulada no cambian (como las líneas y los costos).
CREATE TRIGGER proteger_planilla_cerrada BEFORE INSERT OR UPDATE OR DELETE ON "planilla"."computos_de_finiquito"
  FOR EACH ROW EXECUTE FUNCTION planilla.proteger_planilla_cerrada();--> statement-breakpoint

-- Hermano (§23.4.4): una relación con finiquito vigente en una planilla no anulada no cambia sus fechas, su causa de fin
-- ni su antigüedad; tampoco se reabre (`AnularTerminacion`). Se anula la planilla del finiquito y luego se corrige.
CREATE FUNCTION planilla.proteger_relacion_con_finiquito()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
BEGIN
  IF NEW.fecha_de_inicio IS NOT DISTINCT FROM OLD.fecha_de_inicio
     AND NEW.fecha_de_fin IS NOT DISTINCT FROM OLD.fecha_de_fin
     AND NEW.causa_de_fin IS NOT DISTINCT FROM OLD.causa_de_fin
     AND NEW.antiguedad_desde IS NOT DISTINCT FROM OLD.antiguedad_desde THEN
    RETURN NEW;
  END IF;
  IF EXISTS (
       SELECT 1 FROM planilla.recibos rc JOIN planilla.planillas p ON p.id = rc.planilla_id
        WHERE rc.relacion_id = OLD.id AND rc.tipo_de_planilla = 'finiquito' AND rc.vigente AND p.estado <> 'anulada') THEN
    RAISE EXCEPTION 'relacion_con_finiquito' USING ERRCODE = 'AR010';
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.proteger_relacion_con_finiquito() FROM PUBLIC;--> statement-breakpoint
CREATE TRIGGER proteger_relacion_con_finiquito BEFORE UPDATE ON "planilla"."relaciones_laborales"
  FOR EACH ROW EXECUTE FUNCTION planilla.proteger_relacion_con_finiquito();--> statement-breakpoint

-- Cuántas relaciones terminadas entran en un finiquito del grupo, sin limitar por alcance (calcular exige ver todas, §10.1).
CREATE FUNCTION planilla.relaciones_por_liquidar(grupo uuid, desde date, hasta date, planilla uuid)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT count(*)::integer
    FROM planilla.relaciones_laborales r
   WHERE r.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND r.causa_de_fin IS NOT NULL
     AND r.fecha_de_fin BETWEEN desde AND hasta
     AND (SELECT c.grupo_de_pago_id FROM planilla.condiciones c
           WHERE c.relacion_id = r.id ORDER BY c.vigente_desde DESC LIMIT 1) = grupo
     AND NOT EXISTS (
           SELECT 1 FROM planilla.recibos rc
            WHERE rc.relacion_id = r.id AND rc.tipo_de_planilla = 'finiquito' AND rc.vigente AND rc.planilla_id <> planilla);
$$;--> statement-breakpoint

-- Los recibos ordinarios y complementarios aprobados o pagados de las personas (de todas sus relaciones: la cadena de
-- antigüedad la recorta el dominio), para los promedios del aguinaldo, el Bono 14 y las vacaciones.
CREATE FUNCTION planilla.historial_para_finiquito(planilla uuid, trabajadores uuid[])
RETURNS TABLE (trabajador_id uuid, periodo_desde date, periodo_hasta date, base_ordinaria numeric, base_vacaciones numeric)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT rc.trabajador_id, rc.periodo_desde, rc.periodo_hasta, rc.base_ordinaria, rc.base_vacaciones
    FROM planilla.recibos rc
    JOIN planilla.planillas p ON p.id = rc.planilla_id
   WHERE rc.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND rc.trabajador_id = ANY (trabajadores)
     AND rc.planilla_id <> planilla
     AND rc.vigente
     AND p.estado IN ('aprobada', 'pagada')
     AND rc.tipo_de_planilla IN ('ordinaria', 'complementaria');
$$;--> statement-breakpoint

-- Lo pagado y lo provisionado de aguinaldo, Bono 14 y vacaciones, y las vacaciones gozadas, por línea de recibo aprobado.
CREATE FUNCTION planilla.prestaciones_para_finiquito(planilla uuid, trabajadores uuid[])
RETURNS TABLE (trabajador_id uuid, naturaleza text, periodo_de_prestacion date, periodo_hasta date, monto numeric, cantidad numeric)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT rc.trabajador_id, l.naturaleza, l.periodo_de_prestacion, rc.periodo_hasta, l.monto, l.cantidad
    FROM planilla.lineas_de_recibo l
    JOIN planilla.recibos rc ON rc.id = l.recibo_id
    JOIN planilla.planillas p ON p.id = rc.planilla_id
   WHERE rc.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND rc.trabajador_id = ANY (trabajadores)
     AND rc.planilla_id <> planilla
     AND rc.vigente
     AND p.estado IN ('aprobada', 'pagada')
     AND l.naturaleza IN ('aguinaldo', 'bono_14', 'vacaciones_gozadas', 'provision_aguinaldo', 'provision_bono_14', 'provision_vacaciones');
$$;--> statement-breakpoint

-- Lo que impide liquidar a una persona (§23.4.2): novedades de lo ya devengado que ninguna planilla aprobada tomó (las de monto
-- son del propio finiquito), recibos suyos en una planilla sin aprobar y la ordinaria del grupo que contiene su fecha de fin.
CREATE FUNCTION planilla.pendientes_para_finiquito(planilla uuid, grupo uuid, trabajadores uuid[], fines date[])
RETURNS TABLE (trabajador_id uuid, novedades_pendientes integer, recibos_sin_aprobar integer, ordinaria_sin_aprobar boolean)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT t.trabajador_id,
         (SELECT count(*)::integer FROM planilla.novedades n
           WHERE n.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
             AND n.trabajador_id = t.trabajador_id AND n.estado = 'vigente' AND n.clase <> 'monto' AND n.fecha <= t.fin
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

REVOKE EXECUTE ON FUNCTION planilla.relaciones_por_liquidar(uuid, date, date, uuid) FROM PUBLIC;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.historial_para_finiquito(uuid, uuid[]) FROM PUBLIC;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.prestaciones_para_finiquito(uuid, uuid[]) FROM PUBLIC;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.pendientes_para_finiquito(uuid, uuid, uuid[], date[]) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.relaciones_por_liquidar(uuid, date, date, uuid) TO arrancar_app;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.historial_para_finiquito(uuid, uuid[]) TO arrancar_app;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.prestaciones_para_finiquito(uuid, uuid[]) TO arrancar_app;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.pendientes_para_finiquito(uuid, uuid, uuid[], date[]) TO arrancar_app;--> statement-breakpoint

-- Las configuraciones auditadas (el finiquito entre ellas) dejan una entrada `configurar` en `planilla.configuracion`; lo que
-- cambia lo que se paga no se depura mientras exista la empresa (Código de Trabajo, arts. 61 y 102).
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES ('planilla.configuracion', 'Cada cambio de las reglas con que se calcula y se paga la planilla sustenta lo pagado, mientras exista la empresa (Código de Trabajo, arts. 61 y 102)')
ON CONFLICT DO NOTHING;
