-- PL-8d (docs/modulos/diseno-planilla.md §37.5 y §37.6). Corre como el dueño de la base. Las funciones siguen la regla de las
-- anteriores: `security definer`, la empresa sale de `app.empresa_id` y devuelven solo ids o números.

-- Las novedades que puso una condonación o un reintegro y que la planilla calculada todavía no tomó: sin volver a calcular,
-- quedarían huérfanas en un período cerrado. Cuentan como un descuento cambiado después de calcular.
CREATE FUNCTION planilla.novedades_de_descuentos_sin_tomar(planilla uuid)
RETURNS bigint
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT count(*)
    FROM planilla.planillas p
    JOIN planilla.novedades n ON n.empresa_id = p.empresa_id AND n.fecha BETWEEN p.desde AND p.hasta
   WHERE p.id = planilla
     AND p.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND n.origen = 'descuentos' AND n.estado = 'vigente' AND n.planilla_id IS NULL
     AND EXISTS (
       SELECT 1 FROM planilla.recibos rc
        WHERE rc.planilla_id = p.id AND rc.trabajador_id = n.trabajador_id AND rc.vigente);
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.novedades_de_descuentos_sin_tomar(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.novedades_de_descuentos_sin_tomar(uuid) TO arrancar_app;--> statement-breakpoint

-- ¿Anular la planilla dejaría algún descuento con más reintegrado que lo descontado por las demás planillas aprobadas? Lo
-- reintegrado salió de lo que esta descontó: primero se anula el reintegro. Se miran todos los recibos de la planilla.
CREATE FUNCTION planilla.hay_reintegros_sin_respaldo(planilla uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT EXISTS (
    SELECT 1
      FROM planilla.descuentos_programados d
     WHERE d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       AND EXISTS (
         SELECT 1 FROM planilla.lineas_de_recibo l
           JOIN planilla.recibos rc ON rc.id = l.recibo_id
          WHERE l.descuento_programado_id = d.id AND rc.planilla_id = planilla)
       AND (SELECT coalesce(sum(a.monto), 0) FROM planilla.abonos_y_reintegros a
             WHERE a.descuento_id = d.id AND a.tipo = 'reintegro' AND a.estado = 'vigente')
         > (SELECT coalesce(sum(l.monto), 0)
              FROM planilla.lineas_de_recibo l
              JOIN planilla.recibos rc ON rc.id = l.recibo_id
              JOIN planilla.planillas p ON p.id = rc.planilla_id
             WHERE l.descuento_programado_id = d.id AND rc.vigente AND p.id <> planilla
               AND p.estado IN ('aprobada', 'pagada')));
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.hay_reintegros_sin_respaldo(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.hay_reintegros_sin_respaldo(uuid) TO arrancar_app;--> statement-breakpoint

-- Lo que la planilla ordinaria del período de cada vale ya tomó (la que se calcula no cuenta): lo que pasa de ahí es el
-- excedente que se cobra en los períodos mínimos del plan.
CREATE FUNCTION planilla.tomado_en_el_periodo_de_los_vales(planilla uuid, trabajadores uuid[])
RETURNS TABLE (descuento_id uuid, tomado numeric)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT d.id, sum(l.monto)
    FROM planilla.descuentos_programados d
    JOIN planilla.lineas_de_recibo l ON l.descuento_programado_id = d.id
    JOIN planilla.recibos rc ON rc.id = l.recibo_id AND rc.vigente
    JOIN planilla.planillas p ON p.id = rc.planilla_id
   WHERE d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND d.trabajador_id = ANY (trabajadores)
     AND d.forma = 'vale_del_periodo'
     AND p.id <> planilla
     AND p.tipo <> 'complementaria'
     AND p.estado IN ('calculada', 'aprobada', 'pagada')
     AND d.fecha_de_inicio BETWEEN p.desde AND p.hasta
   GROUP BY d.id;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.tomado_en_el_periodo_de_los_vales(uuid, uuid[]) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.tomado_en_el_periodo_de_los_vales(uuid, uuid[]) TO arrancar_app;
