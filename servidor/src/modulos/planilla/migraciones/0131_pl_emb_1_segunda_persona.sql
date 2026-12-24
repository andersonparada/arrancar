-- PL-EMB-1, paso 3a (docs/modulos/diseno-planilla.md §43.4, disparadores 1, 3 y 4): la segunda persona sobre los
-- embargos ya registrados. Ni terminar, ni anular, ni mover las fechas, ni cambiar lo que pide una orden que compite
-- se hace con una sola persona; y una orden anterior a otra queda por autorizar.

-- Los cambios de un embargo que piden la autorización de otra persona. `nuevo` trae las columnas que se quieren dejar
-- (o la fila entera, desde el disparador): es la única regla, que usan los casos de uso y la base.
CREATE FUNCTION planilla.tipos_por_autorizar(descuento uuid, nuevo jsonb)
RETURNS text[] LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  d planilla.descuentos_programados%ROWTYPE;
  n planilla.descuentos_programados%ROWTYPE;
  antes jsonb;
  despues jsonb;
  con_dinero boolean;
  cambian text[];
  tipos text[] := ARRAY[]::text[];
BEGIN
  SELECT * INTO d FROM planilla.descuentos_programados x
   WHERE x.id = descuento AND x.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND x.clase IN ('embargo_alimentos', 'embargo_comun');
  IF d.id IS NULL THEN RETURN tipos; END IF;
  antes := to_jsonb(d);
  despues := antes || nuevo;
  n := jsonb_populate_record(d, nuevo);
  SELECT coalesce(array_agg(c), ARRAY[]::text[]) INTO cambian FROM jsonb_object_keys(despues) c
   WHERE NOT planilla.mismo_valor(antes -> c, despues -> c);
  IF n.estado IS DISTINCT FROM d.estado AND n.estado IN ('terminado', 'anulado') THEN
    IF planilla.embargo_compite(d.id, CASE n.estado WHEN 'anulado' THEN 'anular' ELSE 'terminar' END)
       OR planilla.retenido_sin_entregar(d.id) > 0 THEN
      tipos := tipos || CASE n.estado WHEN 'anulado' THEN 'anular' ELSE 'terminar' END::text;
    END IF;
  END IF;
  IF cambian && ARRAY['fecha_de_notificacion', 'alimentos_atrasados_desde'] THEN
    con_dinero := planilla.retenido_sin_entregar(d.id) > 0 OR planilla.descuento_aplicado(d.id)
      OR planilla.hay_dinero_comun_sin_entregar(d.trabajador_id)
      OR (planilla.es_alimentos_privilegiados(d) IS DISTINCT FROM planilla.es_alimentos_privilegiados(n)
        AND planilla.embargo_compite(d.id, 'terminar'));
    IF 'fecha_de_notificacion' = ANY (cambian)
       AND (con_dinero OR planilla.embargo_compite(d.id, 'corregir_recepcion')) THEN
      tipos := tipos || 'corregir_recepcion'::text;
    END IF;
    IF 'alimentos_atrasados_desde' = ANY (cambian)
       AND (con_dinero OR planilla.embargo_compite(d.id, 'corregir_alimentos_atrasados')) THEN
      tipos := tipos || 'corregir_alimentos_atrasados'::text;
    END IF;
  END IF;
  IF cambian && planilla.columnas_de_autorizacion('corregir_lo_que_pide')
     AND planilla.embargo_compite(d.id, 'corregir_lo_que_pide') THEN
    tipos := tipos || 'corregir_lo_que_pide'::text;
  END IF;
  RETURN tipos;
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.tipos_por_autorizar(uuid, jsonb) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.tipos_por_autorizar(uuid, jsonb) TO arrancar_app;
--> statement-breakpoint
-- ¿La orden queda antes que otra de su clase que todavía cuenta, o continúa una terminada por reducción o aclaración del
-- mismo expediente? Entonces su fecha escrita la confirma otra persona (`alta_anterior`).
CREATE FUNCTION planilla.necesita_alta_anterior(descuento uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM planilla.descuentos_programados d
      JOIN planilla.descuentos_programados o
        ON o.trabajador_id = d.trabajador_id AND o.empresa_id = d.empresa_id AND o.id <> d.id
       AND o.clase IN ('embargo_alimentos', 'embargo_comun')
     WHERE d.id = descuento AND d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       AND d.clase IN ('embargo_alimentos', 'embargo_comun')
       AND planilla.es_alimentos_privilegiados(o) = planilla.es_alimentos_privilegiados(d)
       AND ((planilla.orden_que_cuenta(o.id, d.fecha_de_inicio)
             AND o.fecha_de_notificacion > d.fecha_de_notificacion)
         OR (o.estado = 'terminado' AND o.expediente = d.expediente AND EXISTS (
              SELECT 1 FROM planilla.resoluciones_de_embargos r
               WHERE r.empresa_id = d.empresa_id AND r.tipo = 'reduccion_o_aclaracion' AND r.anulada_en IS NULL
                 AND (r.descuento_id = o.id OR EXISTS (
                   SELECT 1 FROM planilla.ordenes_de_la_resolucion x
                    WHERE x.resolucion_id = r.id AND x.descuento_id = o.id))))));
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.necesita_alta_anterior(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.necesita_alta_anterior(uuid) TO arrancar_app;
--> statement-breakpoint
-- El cierre que hace una planilla aprobada por cubrirse el monto, o un finiquito, no lo decide una persona. No se cree por
-- su texto: la planilla debe estar aprobada, con un recibo vigente de la persona y, si no es finiquito, con línea de la orden.
CREATE FUNCTION planilla.es_cierre_de_planilla(orden planilla.descuentos_programados)
RETURNS boolean LANGUAGE sql STABLE SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT orden.estado = 'terminado' AND orden.causa_del_cierre = 'planilla' AND EXISTS (
    SELECT 1 FROM planilla.planillas p
      JOIN planilla.recibos rc ON rc.planilla_id = p.id AND rc.vigente AND rc.trabajador_id = orden.trabajador_id
     WHERE p.id = orden.cubierto_en_planilla_id AND p.empresa_id = orden.empresa_id
       AND p.estado IN ('aprobada', 'pagada')
       AND (p.tipo = 'finiquito' OR EXISTS (
         SELECT 1 FROM planilla.lineas_de_recibo l
          WHERE l.recibo_id = rc.id AND l.descuento_programado_id = orden.id)));
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.es_cierre_de_planilla(planilla.descuentos_programados) FROM PUBLIC;
--> statement-breakpoint
-- Disparador 1: quién registró un embargo lo pone la base y no cambia; un descuento no pasa a serlo ni deja de serlo.
CREATE TRIGGER fijar_autoria_de_embargo BEFORE INSERT ON planilla.descuentos_programados
  FOR EACH ROW WHEN (NEW.clase IN ('embargo_alimentos', 'embargo_comun'))
  EXECUTE FUNCTION planilla.fijar_autoria_de_embargo();
--> statement-breakpoint
CREATE FUNCTION planilla.proteger_autoria_de_embargo()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
BEGIN
  IF (OLD.clase IN ('embargo_alimentos', 'embargo_comun')) <> (NEW.clase IN ('embargo_alimentos', 'embargo_comun'))
     OR NEW.creado_por IS DISTINCT FROM OLD.creado_por OR NEW.creado_en IS DISTINCT FROM OLD.creado_en THEN
    RAISE EXCEPTION 'autoria_de_embargo_fija' USING ERRCODE = 'AR010';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.proteger_autoria_de_embargo() FROM PUBLIC;
--> statement-breakpoint
CREATE TRIGGER proteger_autoria_de_embargo BEFORE UPDATE ON planilla.descuentos_programados
  FOR EACH ROW WHEN (OLD.clase IN ('embargo_alimentos', 'embargo_comun')
    OR NEW.clase IN ('embargo_alimentos', 'embargo_comun'))
  EXECUTE FUNCTION planilla.proteger_autoria_de_embargo();
--> statement-breakpoint
-- Disparador 3: cada cambio que pide segunda persona exige su autorización, dada en esta transacción y campo por campo.
CREATE FUNCTION planilla.proteger_hecho_que_ordena()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  tipos text[];
  tipo_revisado text;
BEGIN
  IF NEW.estado = 'anulado' AND OLD.estado <> 'anulado' THEN
    NEW.anulado_por := coalesce(nullif(current_setting('app.usuario_id', true), '')::uuid, NEW.anulado_por);
  END IF;
  tipos := planilla.tipos_por_autorizar(OLD.id, to_jsonb(NEW));
  IF planilla.es_cierre_de_planilla(NEW) THEN tipos := array_remove(tipos, 'terminar'); END IF;
  FOREACH tipo_revisado IN ARRAY tipos LOOP
    IF planilla.autorizacion_exacta(OLD.id, tipo_revisado, to_jsonb(OLD), to_jsonb(NEW)) IS NULL THEN
      RAISE EXCEPTION 'cambio_sin_autorizar' USING ERRCODE = 'AR010';
    END IF;
  END LOOP;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.proteger_hecho_que_ordena() FROM PUBLIC;
--> statement-breakpoint
CREATE TRIGGER proteger_hecho_que_ordena BEFORE UPDATE ON planilla.descuentos_programados
  FOR EACH ROW WHEN (OLD.clase IN ('embargo_alimentos', 'embargo_comun'))
  EXECUTE FUNCTION planilla.proteger_hecho_que_ordena();
--> statement-breakpoint
-- Disparador 4: la orden anterior no se guarda sin su solicitud de `alta_anterior`.
CREATE FUNCTION planilla.verificar_alta_de_embargo()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
BEGIN
  IF planilla.necesita_alta_anterior(NEW.id) AND NOT EXISTS (
       SELECT 1 FROM planilla.autorizaciones_de_embargos a
        WHERE a.descuento_id = NEW.id AND a.tipo = 'alta_anterior') THEN
    RAISE EXCEPTION 'alta_anterior_sin_solicitar' USING ERRCODE = 'AR010';
  END IF;
  RETURN NULL;
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.verificar_alta_de_embargo() FROM PUBLIC;
--> statement-breakpoint
CREATE CONSTRAINT TRIGGER verificar_alta_de_embargo AFTER INSERT ON planilla.descuentos_programados
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN (NEW.clase IN ('embargo_alimentos', 'embargo_comun'))
  EXECUTE FUNCTION planilla.verificar_alta_de_embargo();
