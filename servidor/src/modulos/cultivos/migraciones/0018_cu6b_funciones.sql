-- CU-6b: un rubro con cargos por depreciación está en uso, y la auditoría de los cargos no se depura (`diseno-cultivos.md` §5.11 b, §10.2).

-- Un rubro con aplicaciones (CU-4), asignaciones (CU-5), repartos (CU-6) o cargos por depreciación (CU-6b) está en uso.
CREATE OR REPLACE FUNCTION cultivos.rubro_en_uso(rubro uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM cultivos.tipos_de_labor t
                  WHERE t.rubro_id = rubro AND t.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid)
      OR EXISTS (SELECT 1 FROM cultivos.renglones_de_presupuesto r
                  WHERE r.rubro_id = rubro AND r.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid)
      OR EXISTS (SELECT 1 FROM cultivos.labores l
                  WHERE l.rubro_id = rubro AND l.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid)
      OR EXISTS (SELECT 1 FROM cultivos.aplicaciones p
                  WHERE p.rubro_id = rubro AND p.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid)
      OR EXISTS (SELECT 1 FROM cultivos.asignaciones a
                  WHERE a.rubro_id = rubro AND a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid)
      OR EXISTS (SELECT 1 FROM cultivos.repartos r
                  WHERE r.rubro_id = rubro AND r.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid)
      OR EXISTS (SELECT 1 FROM cultivos.cargos_por_depreciacion d
                  WHERE d.rubro_id = rubro AND d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid)
      OR EXISTS (SELECT 1 FROM cultivos.costos_del_ciclo c
                  WHERE c.rubro_id = rubro AND c.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid)
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.rubro_en_uso(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cultivos.rubro_en_uso(uuid) TO arrancar_app;--> statement-breakpoint

-- Los cargos por depreciación reclasifican gasto contable (el de depreciación de la clase del activo): su auditoría no
-- se depura mientras exista la empresa.
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES
  ('cultivos.cargos-por-depreciacion', 'Cargos por depreciación: pasan el gasto de depreciación de Activos fijos al costo de un ciclo o de la bolsa común (Código Tributario arts. 47 y 112)')
ON CONFLICT DO NOTHING;
