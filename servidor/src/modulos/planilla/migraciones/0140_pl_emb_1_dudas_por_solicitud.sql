-- PL-EMB-1, paso 4 (docs/modulos/diseno-planilla.md §43.5): cada solicitud de fechas se autoriza por separado, así que se
-- devuelve lo que pide cada una. Junto en un solo dato, una segunda solicitud tapaba la duda de clase de la primera.
-- El día del registro es el de Guatemala: la base guarda la hora en UTC y desde las 18:00 ya sería el día siguiente.
DROP FUNCTION planilla.embargos_para_medir(uuid[], date);--> statement-breakpoint

CREATE FUNCTION planilla.embargos_para_medir(personas uuid[], desde_el date)
RETURNS TABLE (
  descuento_id uuid, trabajador_id uuid, lugar_sin_confirmar boolean, lo_que_pediria jsonb, recepcion_propuesta jsonb,
  atrasos_propuestos jsonb, registrada_el date, sin_efecto_desde date
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT d.id, d.trabajador_id,
         s.recepcion IS NOT NULL OR s.atrasos IS NOT NULL OR s.alta_sin_confirmar,
         s.pide, s.recepcion, s.atrasos,
         CASE WHEN s.alta_sin_confirmar THEN (d.creado_en AT TIME ZONE 'America/Guatemala')::date END,
         s.cese
    FROM planilla.descuentos_programados d
    CROSS JOIN LATERAL (
      SELECT
        coalesce(bool_or(a.tipo = 'alta_anterior') AND NOT bool_or(a.tipo = 'alta_anterior' AND a.estado = 'autorizada'), false)
          AS alta_sin_confirmar,
        (jsonb_agg(a.cambio -> 'nuevo') FILTER (WHERE a.estado = 'solicitada' AND a.tipo = 'corregir_lo_que_pide')) -> 0 AS pide,
        (jsonb_agg(a.cambio -> 'nuevo') FILTER (WHERE a.estado = 'solicitada' AND a.tipo = 'corregir_recepcion')) -> 0
          AS recepcion,
        (jsonb_agg(a.cambio -> 'nuevo')
          FILTER (WHERE a.estado = 'solicitada' AND a.tipo = 'corregir_alimentos_atrasados')) -> 0 AS atrasos,
        min(CASE
              WHEN a.estado <> 'solicitada' THEN NULL
              WHEN a.tipo = 'anular' THEN date '0001-01-01'
              WHEN a.tipo = 'terminar' THEN coalesce(r.deja_de_retener_desde, r.recibida_el, date '0001-01-01')
            END) AS cese
        FROM planilla.autorizaciones_de_embargos a
        LEFT JOIN planilla.resoluciones_de_embargos r ON r.id = a.resolucion_id
       WHERE a.descuento_id = d.id
    ) s
   WHERE d.trabajador_id = ANY (personas) AND d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND d.clase IN ('embargo_alimentos', 'embargo_comun') AND planilla.orden_que_cuenta(d.id, desde_el);
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.embargos_para_medir(uuid[], date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.embargos_para_medir(uuid[], date) TO arrancar_app;
