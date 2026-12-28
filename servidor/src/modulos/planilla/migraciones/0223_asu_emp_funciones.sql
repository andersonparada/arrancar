-- ASU-EMP: los asuetos de la empresa en la planilla. Las tres funciones `security definer` miran planillas y condiciones de
-- grupos que quien consulta puede no ver; la empresa sale de `app.empresa_id` y no tienen `execute` para `public`.

-- Los días de un rango en que cae un asueto (anual por mes y día, o su fecha única).
CREATE OR REPLACE FUNCTION planilla.dias_del_asueto(a planilla.asuetos_de_empresa, desde date, hasta date)
RETURNS SETOF date
LANGUAGE sql
STABLE
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT d::date
    FROM generate_series(desde::timestamp, hasta::timestamp, interval '1 day') AS d
   WHERE CASE WHEN a.repeticion = 'unica' THEN d::date = a.fecha
              ELSE extract(month FROM d) = a.mes AND extract(day FROM d) = a.dia END;
$$;--> statement-breakpoint
-- A quién de una localidad (o de todas) y de un grupo le toca el asueto algún día del rango: quien gana por día y tenía ese
-- día relación y condición.
CREATE OR REPLACE FUNCTION planilla.con_el_asueto(a planilla.asuetos_de_empresa, grupo uuid, cuando date)
RETURNS SETOF uuid
LANGUAGE sql
STABLE
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT r.trabajador_id
    FROM planilla.condiciones c
    JOIN planilla.relaciones_laborales r ON r.id = c.relacion_id
   WHERE c.empresa_id = a.empresa_id AND c.grupo_de_pago_id = grupo AND c.tipo_de_pago <> 'sueldo'
     AND (a.localidad_id IS NULL OR c.localidad_id = a.localidad_id)
     AND c.vigente_desde <= cuando AND (c.vigente_hasta IS NULL OR c.vigente_hasta >= cuando)
     AND r.fecha_de_inicio <= cuando AND (r.fecha_de_fin IS NULL OR r.fecha_de_fin >= cuando);
$$;--> statement-breakpoint
-- ¿Alguna planilla aprobada o pagada pagó (o debió pagar) ese asueto? Entonces no se elimina ni se le cambia cuándo y dónde.
CREATE OR REPLACE FUNCTION planilla.asueto_de_empresa_usado(asueto uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
      FROM planilla.asuetos_de_empresa a
      JOIN planilla.planillas p ON p.empresa_id = a.empresa_id AND p.estado IN ('aprobada', 'pagada')
       AND p.tipo IN ('ordinaria', 'complementaria')
     CROSS JOIN LATERAL planilla.dias_del_asueto(a, p.desde, p.hasta) AS cuando
     WHERE a.id = asueto AND a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       AND (a.activo OR a.inactivo_desde IS NOT NULL)
       AND (a.inactivo_desde IS NULL OR cuando < a.inactivo_desde)
       -- Un anual no alcanza a lo pagado antes de registrarlo.
       AND (a.repeticion = 'unica' OR cuando >= (a.creado_en AT TIME ZONE 'America/Guatemala')::date
            OR p.calculada_en >= a.creado_en)
       AND EXISTS (SELECT 1 FROM planilla.con_el_asueto(a, p.grupo_de_pago_id, cuando)));
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.asueto_de_empresa_usado(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.asueto_de_empresa_usado(uuid) TO arrancar_app;--> statement-breakpoint
-- A quién le falta un asueto de la empresa en la ordinaria aprobada de ese grupo y período: ninguna planilla se calculó
-- después de registrarlo o cambiarlo. Los admite la complementaria, también a quien no trabajó ni tiene nada anotado; un
-- anual solo desde que se registró.
CREATE OR REPLACE FUNCTION planilla.con_asueto_por_completar(grupo uuid, desde date, hasta date, planilla uuid)
RETURNS SETOF uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT DISTINCT persona
    FROM planilla.asuetos_de_empresa a
    JOIN planilla.planillas p ON p.empresa_id = a.empresa_id AND p.grupo_de_pago_id = grupo AND p.tipo = 'ordinaria'
     AND p.estado IN ('aprobada', 'pagada') AND p.desde = con_asueto_por_completar.desde
     AND p.hasta = con_asueto_por_completar.hasta
   CROSS JOIN LATERAL planilla.dias_del_asueto(a, p.desde, p.hasta) AS cuando
   CROSS JOIN LATERAL planilla.con_el_asueto(a, grupo, cuando) AS persona
   WHERE a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND (a.activo OR a.inactivo_desde IS NOT NULL)
     AND (a.inactivo_desde IS NULL OR cuando < a.inactivo_desde)
     AND (a.repeticion = 'unica' OR cuando >= (a.creado_en AT TIME ZONE 'America/Guatemala')::date)
     AND NOT EXISTS (SELECT 1 FROM planilla.planillas q
                      WHERE q.empresa_id = a.empresa_id AND q.grupo_de_pago_id = grupo
                        AND q.tipo IN ('ordinaria', 'complementaria') AND q.id <> con_asueto_por_completar.planilla
                        AND q.estado IN ('aprobada', 'pagada') AND q.desde = p.desde AND q.hasta = p.hasta
                        AND q.calculada_en >= a.actualizado_en AND q.calculada_en >= q.asuetos_de_empresa_desde);
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.con_asueto_por_completar(uuid, date, date, uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.con_asueto_por_completar(uuid, date, date, uuid) TO arrancar_app;--> statement-breakpoint
-- ¿Un asueto de la empresa del período (o de su semana anterior) se registró o cambió después de calcular, o la planilla se
-- calculó antes de que se pagaran? Entonces no se aprueba sin calcular de nuevo.
CREATE OR REPLACE FUNCTION planilla.asuetos_despues_del_calculo(planilla uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
      FROM planilla.planillas p
      JOIN planilla.asuetos_de_empresa a ON a.empresa_id = p.empresa_id
     CROSS JOIN LATERAL planilla.dias_del_asueto(a, p.desde - 6, p.hasta) AS cuando
     WHERE p.id = planilla AND p.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       AND p.tipo IN ('ordinaria', 'complementaria')
       AND (a.actualizado_en > p.calculada_en
            OR (p.calculada_en < p.asuetos_de_empresa_desde AND (a.activo OR a.inactivo_desde IS NOT NULL)))
       AND EXISTS (SELECT 1 FROM planilla.con_el_asueto(a, p.grupo_de_pago_id, cuando)));
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.asuetos_despues_del_calculo(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.asuetos_despues_del_calculo(uuid) TO arrancar_app;--> statement-breakpoint
-- La complementaria cuenta también a quien le falta un asueto de la empresa.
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
     AND (NOT complementaria
          OR r.trabajador_id IN (SELECT planilla.con_septimo_por_completar(grupo, desde, hasta, planilla))
          OR r.trabajador_id IN (SELECT planilla.con_asueto_por_completar(grupo, desde, hasta, planilla))
          OR EXISTS (
           SELECT 1 FROM planilla.novedades n
            WHERE n.trabajador_id = r.trabajador_id
              AND n.empresa_id = c.empresa_id
              AND n.estado = 'vigente'
              AND n.motivo_de_ausencia IS DISTINCT FROM 'vacaciones'
              AND n.grupo_de_pago_id = grupo
              AND n.fecha BETWEEN desde AND hasta
              AND (n.planilla_id IS NULL OR n.planilla_id = planilla)));
$$;
