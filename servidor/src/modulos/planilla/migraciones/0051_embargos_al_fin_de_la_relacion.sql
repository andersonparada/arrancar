-- PL-8f (§37.5): con `planilla.embargos.al_terminar_la_relacion = terminar`, al aprobar un finiquito se terminan los embargos
-- vigentes de quien se liquida, salvo que la persona siga con otra relación abierta. Guardan qué finiquito los terminó
-- (`cubierto_en_planilla_id`): anular el finiquito los vuelve a vigente con `reabrir_descuentos_cubiertos`, sin otra función.
CREATE FUNCTION planilla.terminar_embargos_al_fin_de_la_relacion(planilla uuid)
RETURNS TABLE (descuento_id uuid)
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  UPDATE planilla.descuentos_programados d
     SET estado = 'terminado', cubierto_en_planilla_id = planilla, actualizado_en = now()
    FROM planilla.recibos rc
    JOIN planilla.planillas p ON p.id = rc.planilla_id
   WHERE d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND p.id = planilla
     AND p.empresa_id = d.empresa_id
     AND p.tipo = 'finiquito'
     AND p.estado IN ('aprobada', 'pagada')
     AND rc.vigente
     AND rc.trabajador_id = d.trabajador_id
     AND d.clase IN ('embargo_alimentos', 'embargo_comun')
     AND d.estado = 'vigente'
     AND NOT EXISTS (
       SELECT 1 FROM planilla.relaciones_laborales r
        WHERE r.empresa_id = d.empresa_id
          AND r.trabajador_id = d.trabajador_id
          AND r.id <> rc.relacion_id
          AND (r.fecha_de_fin IS NULL OR r.fecha_de_fin > rc.periodo_hasta))
  RETURNING d.id;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.terminar_embargos_al_fin_de_la_relacion(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.terminar_embargos_al_fin_de_la_relacion(uuid) TO arrancar_app;
