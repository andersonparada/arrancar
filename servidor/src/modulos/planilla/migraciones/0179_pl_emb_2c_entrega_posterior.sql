-- PL-EMB-2c, revisión (docs/modulos/diseno-planilla.md §43.19): una resolución posterior que manda no pagar o entregar lo
-- retenido detiene la devolución por cualquier camino (planilla, Bancos o efectivo) y la que aún espera autorización.
-- Cada función reemplazada parte de su versión vigente.
CREATE FUNCTION planilla.mandan_entregar_despues(la_orden uuid, desde timestamptz)
RETURNS boolean LANGUAGE sql STABLE SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM planilla.resoluciones_de_embargos r
     WHERE r.anulada_en IS NULL AND r.creado_en > desde
       AND (r.tipo = 'no_pagar' OR r.destino_de_lo_retenido IN ('entregar_al_acreedor', 'entregar_al_juzgado'))
       AND (r.descuento_id = la_orden OR EXISTS (SELECT 1 FROM planilla.ordenes_de_la_resolucion n
             WHERE n.resolucion_id = r.id AND n.descuento_id = la_orden AND r.tipo = 'no_pagar')));
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.mandan_entregar_despues(uuid, timestamptz) FROM PUBLIC;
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
        AND NOT planilla.mandan_entregar_despues(a.descuento_id, a.resuelta_en)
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
CREATE OR REPLACE FUNCTION planilla.proteger_aprobacion_con_devolucion()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM planilla.abonos_y_reintegros a
      JOIN planilla.descuentos_programados d ON d.id = a.descuento_id AND d.clase IN ('embargo_alimentos', 'embargo_comun')
      JOIN planilla.autorizaciones_de_embargos x ON x.id = a.autorizacion_id
     WHERE a.empresa_id = NEW.empresa_id AND a.tipo = 'reintegro' AND a.estado = 'vigente'
       AND a.novedad_id IN (SELECT l.novedad_id FROM planilla.lineas_de_recibo l
                              JOIN planilla.recibos rc ON rc.id = l.recibo_id
                             WHERE rc.planilla_id = NEW.id AND rc.vigente AND l.novedad_id IS NOT NULL)
       AND (planilla.devolvible_de_autorizacion(x.id, a.id) < a.monto
         OR (x.tipo = 'devolver_de_mas' AND EXISTS (
           SELECT 1 FROM planilla.descuentos_programados o
            WHERE o.trabajador_id = d.trabajador_id AND o.empresa_id = d.empresa_id AND o.id <> d.id
              AND o.clase IN ('embargo_alimentos', 'embargo_comun') AND o.estado <> 'anulado'
              AND (o.creado_en > x.resuelta_en OR EXISTS (
                SELECT 1 FROM planilla.autorizaciones_de_embargos y
                 WHERE y.descuento_id = o.id AND y.estado = 'autorizada' AND y.resuelta_en > x.resuelta_en
                   AND y.tipo LIKE 'corregir%')))))) THEN
    RAISE EXCEPTION 'planilla_con_descuentos_por_revisar' USING ERRCODE = 'AR010';
  END IF;
  RETURN NEW;
END;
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
  -- La pedida que todavía no se autoriza; la autorizada deja de ser devolvible (`devolvible_de_autorizacion`).
  IF planilla.mandan_entregar_despues(a.descuento_id, a.creado_en) THEN
    RAISE EXCEPTION 'resolucion_no_permite_devolver' USING ERRCODE = 'AR010';
  END IF;
  PERFORM planilla.verificar_causa_de_la_devolucion(a);
END;
$$;
