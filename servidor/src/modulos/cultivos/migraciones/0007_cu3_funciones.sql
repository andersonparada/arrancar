-- CU-3: funciones `security definer` de Cultivos (`diseno-cultivos.md` §5.18, S-1 y S-10).
--
-- Corren como el dueño, con `search_path` vacío. La empresa sale de `app.empresa_id` (la fija la unidad de trabajo), nunca
-- de un parámetro, y las que borran revisan además que el usuario vea la localidad del registro (las mismas reglas que
-- la política de alcance). Ninguna devuelve montos. `arrancar_app` no puede borrar ciclos ni plantaciones por su cuenta.

-- Si algo depende del tipo de labor (labores o renglones del presupuesto), también en localidades que el operador no ve.
CREATE OR REPLACE FUNCTION cultivos.tipo_de_labor_en_uso(tipo uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM cultivos.labores l
     WHERE l.tipo_de_labor_id = tipo AND l.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
  ) OR EXISTS (
    SELECT 1 FROM cultivos.renglones_de_presupuesto r
     WHERE r.tipo_de_labor_id = tipo AND r.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
  )
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.tipo_de_labor_en_uso(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cultivos.tipo_de_labor_en_uso(uuid) TO arrancar_app;--> statement-breakpoint

-- Si algo depende del rubro: tipos de labor, presupuesto, labores o costos.
CREATE OR REPLACE FUNCTION cultivos.rubro_en_uso(rubro uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM cultivos.tipos_de_labor t
                  WHERE t.rubro_id = rubro AND t.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid)
      OR EXISTS (SELECT 1 FROM cultivos.renglones_de_presupuesto r
                  WHERE r.rubro_id = rubro AND r.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid)
      OR EXISTS (SELECT 1 FROM cultivos.labores l
                  WHERE l.rubro_id = rubro AND l.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid)
      OR EXISTS (SELECT 1 FROM cultivos.costos_del_ciclo c
                  WHERE c.rubro_id = rubro AND c.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid)
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.rubro_en_uso(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cultivos.rubro_en_uso(uuid) TO arrancar_app;--> statement-breakpoint

-- Si el jornalero está en el detalle de alguna labor.
CREATE OR REPLACE FUNCTION cultivos.jornalero_en_uso(jornalero uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM cultivos.trabajadores_de_labor t
     WHERE t.jornalero_id = jornalero AND t.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
  )
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.jornalero_en_uso(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cultivos.jornalero_en_uso(uuid) TO arrancar_app;--> statement-breakpoint

-- Si el usuario de la transacción ve la localidad (alcance total de las localidades o acceso a ella).
CREATE OR REPLACE FUNCTION cultivos.ve_la_localidad(localidad uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT 'empresas.localidades' = any (string_to_array(current_setting('app.alcance_total', true), ','))
      OR EXISTS (
        SELECT 1 FROM empresas.accesos_a_localidades a
         WHERE a.localidad_id = localidad
           AND a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
           AND a.usuario_id = nullif(current_setting('app.usuario_id', true), '')::uuid
      )
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.ve_la_localidad(uuid) FROM PUBLIC;--> statement-breakpoint

-- Si el ciclo tiene algo registrado: costos, labores o un presupuesto con monto. Cada paso suma aquí lo suyo
-- (aplicaciones, asignaciones, cargos, cosechas, pérdidas y cierres).
CREATE OR REPLACE FUNCTION cultivos.ciclo_con_movimientos(ciclo uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM cultivos.costos_del_ciclo c WHERE c.ciclo_id = ciclo)
      OR EXISTS (SELECT 1 FROM cultivos.labores l WHERE l.ciclo_id = ciclo)
      OR EXISTS (SELECT 1 FROM cultivos.renglones_de_presupuesto r WHERE r.ciclo_id = ciclo AND r.monto > 0)
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.ciclo_con_movimientos(uuid) FROM PUBLIC;--> statement-breakpoint

-- Borra el ciclo y lo que cuelga de él sin historia (sus parcelas y los renglones del presupuesto sin monto).
-- Devuelve: ok, no_encontrado (no existe o no ve su localidad), formacion_vigente, no_planificado, con_movimientos o con_ciclos_ligados.
CREATE OR REPLACE FUNCTION cultivos.eliminar_ciclo(ciclo uuid)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  la_empresa uuid := nullif(current_setting('app.empresa_id', true), '')::uuid;
  el_ciclo cultivos.ciclos%ROWTYPE;
BEGIN
  SELECT * INTO el_ciclo FROM cultivos.ciclos c WHERE c.id = ciclo AND c.empresa_id = la_empresa FOR UPDATE;
  IF NOT FOUND OR NOT cultivos.ve_la_localidad(el_ciclo.localidad_id) THEN RETURN 'no_encontrado'; END IF;
  IF el_ciclo.clase = 'formacion' AND el_ciclo.plantacion_id IS NOT NULL AND EXISTS (
       SELECT 1 FROM cultivos.plantaciones p
        WHERE p.id = el_ciclo.plantacion_id AND p.empresa_id = la_empresa AND p.estado = 'en_formacion')
  THEN RETURN 'formacion_vigente'; END IF;
  IF el_ciclo.estado <> 'planificado' THEN RETURN 'no_planificado'; END IF;
  IF cultivos.ciclo_con_movimientos(ciclo) THEN RETURN 'con_movimientos'; END IF;
  IF EXISTS (SELECT 1 FROM cultivos.ciclos o
              WHERE o.empresa_id = la_empresa AND (o.asociado_a_ciclo_id = ciclo OR o.dividido_de_ciclo_id = ciclo))
  THEN RETURN 'con_ciclos_ligados'; END IF;
  DELETE FROM cultivos.renglones_de_presupuesto WHERE ciclo_id = ciclo AND empresa_id = la_empresa;
  DELETE FROM cultivos.parcelas_de_ciclos WHERE ciclo_id = ciclo AND empresa_id = la_empresa;
  DELETE FROM cultivos.ciclos WHERE id = ciclo AND empresa_id = la_empresa;
  RETURN 'ok';
END
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.eliminar_ciclo(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cultivos.eliminar_ciclo(uuid) TO arrancar_app;--> statement-breakpoint

-- Borra la plantación en formación y su ciclo de formación, si no tienen historia.
-- Devuelve: ok, no_encontrado, no_en_formacion, con_movimientos o con_ciclos_ligados.
CREATE OR REPLACE FUNCTION cultivos.eliminar_plantacion(plantacion uuid)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  la_empresa uuid := nullif(current_setting('app.empresa_id', true), '')::uuid;
  la_plantacion cultivos.plantaciones%ROWTYPE;
  el_ciclo record;
BEGIN
  SELECT * INTO la_plantacion FROM cultivos.plantaciones p WHERE p.id = plantacion AND p.empresa_id = la_empresa FOR UPDATE;
  IF NOT FOUND OR NOT cultivos.ve_la_localidad(la_plantacion.localidad_id) THEN RETURN 'no_encontrado'; END IF;
  IF la_plantacion.estado <> 'en_formacion' THEN RETURN 'no_en_formacion'; END IF;
  FOR el_ciclo IN SELECT c.id, c.estado FROM cultivos.ciclos c WHERE c.plantacion_id = plantacion AND c.empresa_id = la_empresa
  LOOP
    IF el_ciclo.estado <> 'planificado' OR cultivos.ciclo_con_movimientos(el_ciclo.id) THEN RETURN 'con_movimientos'; END IF;
    IF EXISTS (SELECT 1 FROM cultivos.ciclos o
                WHERE o.empresa_id = la_empresa AND (o.asociado_a_ciclo_id = el_ciclo.id OR o.dividido_de_ciclo_id = el_ciclo.id))
    THEN RETURN 'con_ciclos_ligados'; END IF;
  END LOOP;
  FOR el_ciclo IN SELECT c.id FROM cultivos.ciclos c WHERE c.plantacion_id = plantacion AND c.empresa_id = la_empresa
  LOOP
    DELETE FROM cultivos.renglones_de_presupuesto WHERE ciclo_id = el_ciclo.id AND empresa_id = la_empresa;
    DELETE FROM cultivos.parcelas_de_ciclos WHERE ciclo_id = el_ciclo.id AND empresa_id = la_empresa;
    DELETE FROM cultivos.ciclos WHERE id = el_ciclo.id AND empresa_id = la_empresa;
  END LOOP;
  DELETE FROM cultivos.parcelas_de_plantaciones WHERE plantacion_id = plantacion AND empresa_id = la_empresa;
  DELETE FROM cultivos.plantaciones WHERE id = plantacion AND empresa_id = la_empresa;
  RETURN 'ok';
END
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.eliminar_plantacion(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cultivos.eliminar_plantacion(uuid) TO arrancar_app;
