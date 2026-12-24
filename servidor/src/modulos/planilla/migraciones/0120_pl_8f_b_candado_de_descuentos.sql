-- PL-8f-B (docs/modulos/diseno-planilla.md, décima revisión de PL-8f). Corre como el dueño de la base.

-- Los descuentos que la aprobación mira o cambia, bloqueados en orden de id: los que tienen línea en la planilla y
-- los vigentes de sus personas. Otra aprobación de los mismos espera aquí y ya lee lo que esta dejó.
CREATE FUNCTION planilla.bloquear_descuentos_de_la_planilla(planilla uuid)
RETURNS bigint
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT count(*) FROM (
    SELECT d.id
      FROM planilla.descuentos_programados d
     WHERE d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       AND (d.id IN (SELECT l.descuento_programado_id
                       FROM planilla.lineas_de_recibo l
                       JOIN planilla.recibos rc ON rc.id = l.recibo_id
                      WHERE rc.planilla_id = planilla AND rc.vigente AND l.descuento_programado_id IS NOT NULL)
         OR (d.estado = 'vigente'
             AND d.trabajador_id IN (SELECT rc.trabajador_id FROM planilla.recibos rc
                                      WHERE rc.planilla_id = planilla AND rc.vigente)))
     ORDER BY d.id
       FOR UPDATE) bloqueados;
$$;--> statement-breakpoint

REVOKE EXECUTE ON FUNCTION planilla.bloquear_descuentos_de_la_planilla(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.bloquear_descuentos_de_la_planilla(uuid) TO arrancar_app;
