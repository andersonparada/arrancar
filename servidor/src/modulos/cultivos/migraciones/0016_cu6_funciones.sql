-- CU-6: un rubro con repartos está en uso, y la auditoría de los repartos no se depura (`diseno-cultivos.md` §5.12, §10.2).

-- Un rubro con aplicaciones (CU-4), asignaciones (CU-5) o repartos (CU-6) está en uso.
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
      OR EXISTS (SELECT 1 FROM cultivos.costos_del_ciclo c
                  WHERE c.rubro_id = rubro AND c.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid)
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.rubro_en_uso(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cultivos.rubro_en_uso(uuid) TO arrancar_app;--> statement-breakpoint

-- Los repartos reclasifican gasto contable (lo no absorbido va a gasto): su auditoría no se depura mientras exista la empresa.
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES
  ('cultivos.repartos', 'Repartos de la bolsa común: mueven costo a los ciclos y lo no absorbido a gasto del período (Código Tributario arts. 47 y 112)')
ON CONFLICT DO NOTHING;
