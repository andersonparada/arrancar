-- PL-EMB-2c, revisión (docs/modulos/diseno-planilla.md §43.19): la devolución con resolución se compara con la que cita,
-- no con la fecha en que se pidió: pedirla después de una posterior que manda entregar tampoco se permite.
-- Cada función reemplazada parte de su versión de 0179.
CREATE FUNCTION planilla.resolucion_superada(la_resolucion uuid, la_orden uuid)
RETURNS boolean LANGUAGE sql STABLE SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM planilla.resoluciones_de_embargos s
      JOIN planilla.resoluciones_de_embargos r ON (r.recibida_el, r.creado_en) > (s.recibida_el, s.creado_en)
     WHERE s.id = la_resolucion AND r.anulada_en IS NULL
       AND (r.tipo = 'no_pagar' OR r.destino_de_lo_retenido IN ('entregar_al_acreedor', 'entregar_al_juzgado'))
       AND (r.descuento_id = la_orden OR EXISTS (SELECT 1 FROM planilla.ordenes_de_la_resolucion n
             WHERE n.resolucion_id = r.id AND n.descuento_id = la_orden AND r.tipo = 'no_pagar')));
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.resolucion_superada(uuid, uuid) FROM PUBLIC;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.devolvible_de_autorizacion(la_autorizacion uuid, sin uuid)
RETURNS numeric LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT (
    (SELECT coalesce(sum(d.monto), 0) FROM planilla.lineas_de_devolucion d
       JOIN planilla.autorizaciones_de_embargos a ON a.id = d.autorizacion_id
       JOIN planilla.lineas_de_recibo l ON l.id = d.linea_de_recibo_id
       JOIN planilla.recibos rc ON rc.id = l.recibo_id AND rc.vigente
       JOIN planilla.planillas p ON p.id = rc.planilla_id AND p.estado IN ('aprobada', 'pagada')
      WHERE d.autorizacion_id = la_autorizacion AND d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
        AND NOT EXISTS (SELECT 1 FROM planilla.autorizaciones_de_embargos c
          WHERE c.descuento_id = a.descuento_id AND c.estado = 'autorizada' AND c.tipo LIKE 'corregir%'
            AND c.resuelta_en > a.resuelta_en)
        AND NOT CASE WHEN a.tipo = 'devolver' THEN planilla.resolucion_superada(a.resolucion_id, a.descuento_id)
          ELSE planilla.mandan_entregar_despues(a.descuento_id, a.resuelta_en) END
        AND d.monto <= l.monto - planilla.salido_de_la_linea(l.id, a.id)
        AND (a.tipo <> 'devolver' OR (NOT planilla.hubo_otro_embargo(l.id) AND NOT planilla.linea_tras_el_cese(l.id)
          AND NOT planilla.orden_por_error(a.descuento_id)))
        AND (a.tipo <> 'devolver_de_mas' OR NOT EXISTS (SELECT 1 FROM planilla.freno_de_la_orden(a.descuento_id) f
          WHERE f.detiene_todo OR f.detenido > 0)))
    - (SELECT coalesce(sum(r.monto), 0) FROM planilla.abonos_y_reintegros r
        WHERE r.autorizacion_id = la_autorizacion AND r.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
          AND r.estado <> 'anulado' AND r.id IS DISTINCT FROM sin))::numeric(14, 2);
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.verificar_devolucion(a planilla.autorizaciones_de_embargos)
RETURNS void LANGUAGE plpgsql VOLATILE SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  suma numeric(14, 2);
  beneficiarios integer;
BEGIN
  PERFORM planilla.bloquear_retenciones(ARRAY[a.descuento_id], ARRAY[]::uuid[]);
  SELECT coalesce(sum(d.monto), 0), count(DISTINCT coalesce(l.beneficiario_acreditado_id, a.descuento_id))
    INTO suma, beneficiarios
    FROM planilla.lineas_de_devolucion d JOIN planilla.lineas_de_recibo l ON l.id = d.linea_de_recibo_id
   WHERE d.autorizacion_id = a.id;
  IF suma <> a.monto THEN RAISE EXCEPTION 'devolucion_sin_sus_lineas' USING ERRCODE = 'AR010'; END IF;
  IF beneficiarios > 1 THEN RAISE EXCEPTION 'devolucion_de_varios_beneficiarios' USING ERRCODE = 'AR010'; END IF;
  IF EXISTS (
    SELECT 1 FROM planilla.lineas_de_devolucion d
      LEFT JOIN planilla.lineas_de_recibo l ON l.id = d.linea_de_recibo_id AND l.descuento_programado_id = a.descuento_id
      LEFT JOIN planilla.recibos rc ON rc.id = l.recibo_id AND rc.vigente
      LEFT JOIN planilla.planillas p ON p.id = rc.planilla_id AND p.estado IN ('aprobada', 'pagada')
     WHERE d.autorizacion_id = a.id
       AND (p.id IS NULL OR d.descuento_id <> a.descuento_id OR d.retenido <> l.monto
         OR d.monto > l.monto - planilla.salido_de_la_linea(l.id, a.id))) THEN
    RAISE EXCEPTION 'devolucion_excede_lo_devolvible' USING ERRCODE = 'AR010';
  END IF;
  IF a.tipo = 'devolver_de_mas' AND EXISTS (SELECT 1 FROM planilla.freno_de_la_orden(a.descuento_id) f
       WHERE f.detiene_todo OR f.detenido > 0) THEN
    RAISE EXCEPTION 'devolucion_con_no_pagar' USING ERRCODE = 'AR010';
  END IF;
  -- Al pedir y al autorizar; la autorizada deja de ser devolvible (`devolvible_de_autorizacion`).
  IF (CASE WHEN a.tipo = 'devolver' THEN planilla.resolucion_superada(a.resolucion_id, a.descuento_id)
       ELSE planilla.mandan_entregar_despues(a.descuento_id, a.creado_en) END) THEN
    RAISE EXCEPTION 'resolucion_no_permite_devolver' USING ERRCODE = 'AR010';
  END IF;
  PERFORM planilla.verificar_causa_de_la_devolucion(a);
END;
$$;
