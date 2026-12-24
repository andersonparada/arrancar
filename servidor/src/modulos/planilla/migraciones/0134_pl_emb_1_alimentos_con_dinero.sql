-- PL-EMB-1, corrección de la revisión del paso 3a (docs/modulos/diseno-planilla.md §43.3 c): lo que dicen unos alimentos
-- también puede soltar dinero retenido por OTRA orden de alimentos, así que no basta con mirar el dinero común.

-- ¿Cambiar lo que dicen los alimentos de `orden` pide segunda persona? Sí con dinero común sin entregar, o con dinero de
-- cualquier otro embargo de la persona. El de la propia orden no cuenta por sí solo: ella no se frena a sí misma.
CREATE FUNCTION planilla.hay_dinero_que_los_alimentos_pueden_soltar(persona uuid, orden uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT planilla.hay_dinero_comun_sin_entregar(persona) OR EXISTS (
    SELECT 1 FROM planilla.descuentos_programados o
     WHERE o.trabajador_id = persona AND o.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       AND o.id <> orden AND o.clase IN ('embargo_alimentos', 'embargo_comun')
       AND planilla.retenido_sin_entregar(o.id) > 0);
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.hay_dinero_que_los_alimentos_pueden_soltar(uuid, uuid) FROM PUBLIC;
--> statement-breakpoint
-- Reemplaza a la de 0133: el alcance y los atrasos se preguntan a la función de arriba.
CREATE OR REPLACE FUNCTION planilla.tipos_por_autorizar(descuento uuid, nuevo jsonb)
RETURNS text[] LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  d planilla.descuentos_programados%ROWTYPE;
  n planilla.descuentos_programados%ROWTYPE;
  antes jsonb;
  despues jsonb;
  con_dinero boolean;
  de_embargo boolean;
  sueltan boolean;
  cambian text[];
  tipos text[] := ARRAY[]::text[];
BEGIN
  SELECT * INTO d FROM planilla.descuentos_programados x
   WHERE x.id = descuento AND x.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND x.clase IN ('embargo_alimentos', 'embargo_comun');
  IF d.id IS NULL THEN RETURN tipos; END IF;
  antes := coalesce((SELECT to_jsonb(o) FROM planilla.ordenes_de_embargo o WHERE o.descuento_id = d.id), '{}'::jsonb)
    || to_jsonb(d);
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
  de_embargo := planilla.hay_dinero_de_embargo_sin_entregar(d.trabajador_id);
  sueltan := planilla.hay_dinero_que_los_alimentos_pueden_soltar(d.trabajador_id, d.id);
  IF cambian && ARRAY['fecha_de_notificacion', 'alimentos_atrasados_desde'] THEN
    con_dinero := de_embargo OR planilla.descuento_aplicado(d.id)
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
  IF sueltan AND cambian && ARRAY['trae_atrasos', 'monto_de_atrasos']
     AND NOT 'corregir_alimentos_atrasados' = ANY (tipos) THEN
    tipos := tipos || 'corregir_alimentos_atrasados'::text;
  END IF;
  IF sueltan AND cambian && planilla.columnas_de_autorizacion('corregir_alcance') THEN
    tipos := tipos || 'corregir_alcance'::text;
  END IF;
  IF cambian && planilla.columnas_de_autorizacion('cambiar_entrega') AND planilla.descuento_aplicado(d.id) THEN
    tipos := tipos || 'cambiar_entrega'::text;
  END IF;
  IF cambian && planilla.columnas_de_autorizacion('corregir_lo_que_pide')
     AND (planilla.embargo_compite(d.id, 'corregir_lo_que_pide')
       OR (de_embargo AND 'fecha_de_inicio' = ANY (cambian))) THEN
    tipos := tipos || 'corregir_lo_que_pide'::text;
  END IF;
  RETURN tipos;
END;
$$;
--> statement-breakpoint
-- Disparador 5 (reemplaza al de 0132): la base exige lo mismo.
CREATE OR REPLACE FUNCTION planilla.proteger_entrega_ordenada()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  d planilla.descuentos_programados%ROWTYPE;
  cambia boolean;
  pidio uuid;
  tipo_revisado text;
BEGIN
  SELECT * INTO d FROM planilla.descuentos_programados WHERE id = NEW.descuento_id AND empresa_id = NEW.empresa_id;
  IF d.id IS NULL OR d.clase NOT IN ('embargo_alimentos', 'embargo_comun') THEN
    RAISE EXCEPTION 'orden_solo_de_embargo' USING ERRCODE = 'AR010';
  END IF;
  IF NEW.por_completar THEN
    IF TG_OP = 'INSERT' THEN RAISE EXCEPTION 'orden_incompleta' USING ERRCODE = 'AR010'; END IF;
    IF NOT OLD.por_completar THEN RAISE EXCEPTION 'orden_incompleta' USING ERRCODE = 'AR010'; END IF;
  END IF;
  cambia := TG_OP = 'INSERT';
  IF NOT cambia THEN
    cambia := (NEW.entrega_ordenada, NEW.receptor_ordenado, NEW.cuenta_de_entrega)
      IS DISTINCT FROM (OLD.entrega_ordenada, OLD.receptor_ordenado, OLD.cuenta_de_entrega);
  END IF;
  IF cambia AND NEW.entrega_ordenada = 'al_beneficiario' THEN
    NEW.receptor_ordenado := (SELECT left(t.nombre_mostrar, 150) FROM terceros.terceros t
                               WHERE t.id = d.beneficiario_tercero_id AND t.cuenta_id = d.cuenta_id);
  END IF;
  IF TG_OP = 'INSERT' THEN RETURN NEW; END IF;
  cambia := (NEW.entrega_ordenada, NEW.receptor_ordenado, NEW.cuenta_de_entrega)
    IS DISTINCT FROM (OLD.entrega_ordenada, OLD.receptor_ordenado, OLD.cuenta_de_entrega);
  pidio := planilla.autorizacion_exacta(d.id, 'cambiar_entrega', to_jsonb(OLD), to_jsonb(NEW));
  IF cambia AND pidio IS NULL AND planilla.descuento_aplicado(d.id) THEN
    RAISE EXCEPTION 'entrega_sin_autorizar' USING ERRCODE = 'AR010';
  END IF;
  IF planilla.hay_dinero_que_los_alimentos_pueden_soltar(d.trabajador_id, d.id) THEN
    FOREACH tipo_revisado IN ARRAY ARRAY['corregir_alcance', 'corregir_alimentos_atrasados'] LOOP
      IF EXISTS (SELECT 1 FROM unnest(planilla.columnas_de_autorizacion(tipo_revisado)) c
                  WHERE to_jsonb(OLD) -> c IS DISTINCT FROM to_jsonb(NEW) -> c)
         AND planilla.autorizacion_exacta(d.id, tipo_revisado, to_jsonb(OLD), to_jsonb(NEW)) IS NULL THEN
        RAISE EXCEPTION 'datos_de_alimentos_sin_autorizar' USING ERRCODE = 'AR010';
      END IF;
    END LOOP;
  END IF;
  IF pg_trigger_depth() > 1 AND NEW.receptor_fijado_por IS DISTINCT FROM OLD.receptor_fijado_por THEN
    RETURN NEW;
  END IF;
  NEW.receptor_fijado_por := CASE WHEN cambia THEN coalesce(pidio, nullif(current_setting('app.usuario_id', true), '')::uuid) ELSE OLD.receptor_fijado_por END;
  RETURN NEW;
END;
$$;
