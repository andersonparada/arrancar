-- PL-EMB-1, paso 3b (docs/modulos/diseno-planilla.md §43.4, disparadores 8, 10 y 11, y §43.7): lo retenido de un
-- embargo solo vuelve al trabajador con una autorización `devolver` de otra persona y sin otra orden que alcance ese
-- dinero; y ningún reintegro de una retención para un tercero pasa de lo que falta entregar.

-- Lo que hoy se puede devolver de una orden: lo retenido en planillas aprobadas en las líneas que ninguna otra orden
-- alcanza, menos lo ya reintegrado o por pagar (sin contar `sin`, el reintegro que se está revisando).
CREATE FUNCTION planilla.devolvible_de_embargo(descuento uuid, sin uuid)
RETURNS numeric LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT (
    (SELECT coalesce(sum(l.monto), 0) FROM planilla.lineas_de_recibo l
       JOIN planilla.recibos rc ON rc.id = l.recibo_id
       JOIN planilla.planillas p ON p.id = rc.planilla_id
      WHERE l.descuento_programado_id = descuento AND l.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
        AND rc.vigente AND p.estado IN ('aprobada', 'pagada') AND NOT planilla.hubo_otro_embargo(l.id))
    - (SELECT coalesce(sum(a.monto), 0) FROM planilla.abonos_y_reintegros a
        WHERE a.descuento_id = descuento AND a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
          AND a.tipo = 'reintegro' AND a.estado IN ('vigente', 'por_pagar') AND a.id IS DISTINCT FROM sin))::numeric(14, 2);
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.devolvible_de_embargo(uuid, uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.devolvible_de_embargo(uuid, uuid) TO arrancar_app;
--> statement-breakpoint
-- La fecha más antigua en que puede salir la devolución: ni antes del día en que se autorizó ni del devengo de lo que
-- devuelve. Se devuelve de lo más antiguo a lo más nuevo: `devuelto_en_total` es todo lo devuelto de la orden contando este reintegro.
CREATE FUNCTION planilla.fecha_minima_de_devolucion(autorizacion uuid, devuelto_en_total numeric)
RETURNS date LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT greatest(
    (a.resuelta_en AT TIME ZONE 'America/Guatemala')::date,
    (SELECT min(x.fecha_de_devengo) FROM (
       SELECT p.fecha_de_devengo,
              sum(l.monto) OVER (ORDER BY p.fecha_de_devengo, l.id) AS acumulado
         FROM planilla.lineas_de_recibo l
         JOIN planilla.recibos rc ON rc.id = l.recibo_id
         JOIN planilla.planillas p ON p.id = rc.planilla_id
        WHERE l.descuento_programado_id = a.descuento_id AND l.empresa_id = a.empresa_id AND rc.vigente
          AND p.estado IN ('aprobada', 'pagada') AND NOT planilla.hubo_otro_embargo(l.id)) x
      WHERE x.acumulado >= devuelto_en_total))
    FROM planilla.autorizaciones_de_embargos a
   WHERE a.id = autorizacion AND a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.fecha_minima_de_devolucion(uuid, numeric) FROM PUBLIC;
--> statement-breakpoint
-- La autorización con que se registra o se paga, y que quien la dio no sea quien entrega. Un dato nulo bloquea.
CREATE FUNCTION planilla.exigir_devolucion_autorizada(r planilla.abonos_y_reintegros)
RETURNS planilla.autorizaciones_de_embargos LANGUAGE plpgsql VOLATILE SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  usuario uuid := nullif(current_setting('app.usuario_id', true), '')::uuid;
  a planilla.autorizaciones_de_embargos%ROWTYPE;
BEGIN
  SELECT * INTO a FROM planilla.autorizaciones_de_embargos x
   WHERE x.id = r.autorizacion_id AND x.descuento_id = r.descuento_id AND x.empresa_id = r.empresa_id
     AND x.tipo = 'devolver' AND x.estado = 'autorizada' FOR UPDATE;
  IF a.id IS NULL THEN RAISE EXCEPTION 'devolucion_sin_autorizar' USING ERRCODE = 'AR010'; END IF;
  IF usuario IS NULL OR a.resuelta_por IS NULL OR a.resuelta_por = usuario
     OR r.creado_por IS NULL OR r.creado_por = a.resuelta_por OR r.pagado_por = a.resuelta_por THEN
    RAISE EXCEPTION 'devuelve_otra_persona' USING ERRCODE = 'AR010';
  END IF;
  RETURN a;
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.exigir_devolucion_autorizada(planilla.abonos_y_reintegros) FROM PUBLIC;
--> statement-breakpoint
-- Disparador 8: el reintegro de un embargo, al registrarlo y al pagar el que esperaba. Cierra a la vez la forma directa,
-- la de Bancos, la de la planilla y la del finiquito.
CREATE FUNCTION planilla.proteger_devolucion_de_embargo()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  a planilla.autorizaciones_de_embargos%ROWTYPE;
  usado numeric(14, 2);
  minima date;
BEGIN
  IF NEW.tipo <> 'reintegro' OR NOT EXISTS (SELECT 1 FROM planilla.descuentos_programados d
       WHERE d.id = NEW.descuento_id AND d.empresa_id = NEW.empresa_id
         AND d.clase IN ('embargo_alimentos', 'embargo_comun')) THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' THEN
    IF NOT (OLD.estado = 'por_pagar' AND NEW.estado = 'vigente') THEN RETURN NEW; END IF;
    IF NEW.pagado_por IS NULL THEN RAISE EXCEPTION 'devuelve_otra_persona' USING ERRCODE = 'AR010'; END IF;
  END IF;
  a := planilla.exigir_devolucion_autorizada(NEW);
  IF NEW.forma = 'cheque' THEN RAISE EXCEPTION 'devolucion_sin_cheque' USING ERRCODE = 'AR010'; END IF;
  SELECT coalesce(sum(r.monto), 0) INTO usado FROM planilla.abonos_y_reintegros r
   WHERE r.autorizacion_id = a.id AND r.estado <> 'anulado' AND r.id <> NEW.id;
  IF usado + NEW.monto > a.monto THEN
    RAISE EXCEPTION 'devolucion_excede_lo_autorizado' USING ERRCODE = 'AR010';
  END IF;
  IF NEW.monto > planilla.devolvible_de_embargo(NEW.descuento_id, NEW.id) THEN
    RAISE EXCEPTION 'autorizacion_desactualizada' USING ERRCODE = 'AR010';
  END IF;
  SELECT coalesce(sum(r.monto), 0) + NEW.monto INTO usado FROM planilla.abonos_y_reintegros r
   WHERE r.descuento_id = NEW.descuento_id AND r.tipo = 'reintegro' AND r.estado <> 'anulado' AND r.id <> NEW.id;
  minima := planilla.fecha_minima_de_devolucion(a.id, usado);
  IF coalesce(NEW.fecha_de_pago, NEW.fecha) < minima OR (TG_OP = 'INSERT' AND NEW.fecha < minima) THEN
    RAISE EXCEPTION 'devolucion_con_fecha_anterior' USING ERRCODE = 'AR010';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.proteger_devolucion_de_embargo() FROM PUBLIC;
--> statement-breakpoint
CREATE TRIGGER proteger_devolucion_de_embargo BEFORE INSERT OR UPDATE ON planilla.abonos_y_reintegros
  FOR EACH ROW EXECUTE FUNCTION planilla.proteger_devolucion_de_embargo();
--> statement-breakpoint
-- Disparador 10: la devolución que va con la planilla o el finiquito sale al aprobarlos; si entre tanto otra orden
-- alcanzó ese dinero, no se aprueba. El rechazo no nombra el embargo: aprobar no exige verlos.
CREATE FUNCTION planilla.proteger_aprobacion_con_devolucion()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM planilla.abonos_y_reintegros a
      JOIN planilla.descuentos_programados d ON d.id = a.descuento_id AND d.clase IN ('embargo_alimentos', 'embargo_comun')
     WHERE a.empresa_id = NEW.empresa_id AND a.tipo = 'reintegro' AND a.estado = 'vigente'
       AND a.novedad_id IN (SELECT l.novedad_id FROM planilla.lineas_de_recibo l
                              JOIN planilla.recibos rc ON rc.id = l.recibo_id
                             WHERE rc.planilla_id = NEW.id AND rc.vigente AND l.novedad_id IS NOT NULL)
       AND planilla.devolvible_de_embargo(a.descuento_id, NULL) < 0) THEN
    RAISE EXCEPTION 'planilla_con_descuentos_por_revisar' USING ERRCODE = 'AR010';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.proteger_aprobacion_con_devolucion() FROM PUBLIC;
--> statement-breakpoint
CREATE TRIGGER proteger_aprobacion_con_devolucion BEFORE UPDATE OF estado ON planilla.planillas
  FOR EACH ROW WHEN (OLD.estado IS DISTINCT FROM 'aprobada' AND NEW.estado = 'aprobada')
  EXECUTE FUNCTION planilla.proteger_aprobacion_con_devolucion();
--> statement-breakpoint
-- Disparador 11: en todo lo que se retiene para un tercero, lo reintegrado no pasa de lo que falta entregar.
CREATE FUNCTION planilla.verificar_tope_del_reintegro()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
BEGIN
  IF NEW.tipo <> 'reintegro' THEN RETURN NULL; END IF;
  IF TG_OP = 'UPDATE' THEN
    IF NOT (OLD.estado = 'por_pagar' AND NEW.estado = 'vigente') THEN RETURN NULL; END IF;
  END IF;
  IF NEW.estado <> 'anulado' AND EXISTS (SELECT 1 FROM planilla.descuentos_programados d
       WHERE d.id = NEW.descuento_id AND d.empresa_id = NEW.empresa_id
         AND d.clase NOT IN ('anticipo', 'deuda_con_el_patrono'))
     AND planilla.retenido_sin_entregar(NEW.descuento_id) < 0 THEN
    RAISE EXCEPTION 'reintegro_excede_lo_retenido' USING ERRCODE = 'AR010';
  END IF;
  RETURN NULL;
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.verificar_tope_del_reintegro() FROM PUBLIC;
--> statement-breakpoint
CREATE CONSTRAINT TRIGGER verificar_tope_del_reintegro AFTER INSERT OR UPDATE ON planilla.abonos_y_reintegros
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION planilla.verificar_tope_del_reintegro();
