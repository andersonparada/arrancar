-- PL-EMB-1, corrección de la revisión del paso 3a (docs/modulos/diseno-planilla.md §43.3 c): la devolución registrada que
-- todavía no sale sigue siendo dinero en la empresa. `retenido_sin_entregar` la resta, porque el tope del reintegro lo
-- necesita; para decidir la segunda persona se vuelve a sumar.

-- Lo retenido que hoy sigue en la empresa: lo no entregado, más los reintegros por pagar y los que van en una planilla o
-- finiquito sin aprobar.
CREATE FUNCTION planilla.retenido_en_la_empresa(descuento uuid)
RETURNS numeric LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT (planilla.retenido_sin_entregar(descuento)
    + (SELECT coalesce(sum(a.monto), 0) FROM planilla.abonos_y_reintegros a
        WHERE a.descuento_id = descuento AND a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
          AND a.tipo = 'reintegro'
          AND (a.estado = 'por_pagar'
            OR (a.estado = 'vigente' AND a.novedad_id IS NOT NULL AND NOT planilla.novedad_pagada(a.novedad_id)))))::numeric(14, 2);
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.retenido_en_la_empresa(uuid) FROM PUBLIC;
--> statement-breakpoint
-- Reemplaza a la anterior: pregunta por lo que sigue en la empresa.
CREATE OR REPLACE FUNCTION planilla.hay_dinero_comun_sin_entregar(persona uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM planilla.descuentos_programados o
     WHERE o.trabajador_id = persona AND o.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid AND o.clase IN ('embargo_alimentos', 'embargo_comun')
       AND NOT planilla.es_alimentos_privilegiados(o) AND planilla.retenido_en_la_empresa(o.id) > 0);
$$;
--> statement-breakpoint
-- Reemplaza a la anterior: pregunta por lo que sigue en la empresa.
CREATE OR REPLACE FUNCTION planilla.hay_dinero_de_embargo_sin_entregar(persona uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM planilla.descuentos_programados o
     WHERE o.trabajador_id = persona AND o.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       AND o.clase IN ('embargo_alimentos', 'embargo_comun') AND planilla.retenido_en_la_empresa(o.id) > 0);
$$;
--> statement-breakpoint
-- Reemplaza a la anterior: pregunta por lo que sigue en la empresa.
CREATE OR REPLACE FUNCTION planilla.hay_dinero_que_los_alimentos_pueden_soltar(persona uuid, orden uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT planilla.hay_dinero_comun_sin_entregar(persona) OR EXISTS (
    SELECT 1 FROM planilla.descuentos_programados o
     WHERE o.trabajador_id = persona AND o.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       AND o.id <> orden AND o.clase IN ('embargo_alimentos', 'embargo_comun')
       AND planilla.retenido_en_la_empresa(o.id) > 0);
$$;
--> statement-breakpoint
-- Reemplaza a la anterior: pregunta por lo que sigue en la empresa.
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
       OR planilla.retenido_en_la_empresa(d.id) > 0 THEN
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
