-- CU-5: funciones `security definer` de las asignaciones y auditoría permanente (`diseno-cultivos.md` §3.4, §5.18, S-1).
--
-- Quien anula o elimina una factura en el Libro de compras (o cambia un movimiento de Bancos) puede no ver la localidad
-- del ciclo al que se asignó, así que el aviso no consulta `cultivos.asignaciones` con su RLS: llama a estas funciones,
-- acotadas a `app.empresa_id`, que devuelven solo un conteo (sin montos, ciclos ni localidades). Corren como el dueño,
-- con `search_path` vacío, y solo `arrancar_app` puede ejecutarlas.

-- Cuántas asignaciones vigentes tiene la línea del libro.
CREATE OR REPLACE FUNCTION cultivos.asignaciones_vigentes_de_linea(linea_id uuid)
RETURNS integer
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT count(*)::integer FROM cultivos.asignaciones a
   WHERE a.linea_de_documento_id = linea_id AND a.estado = 'vigente'
     AND a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.asignaciones_vigentes_de_linea(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cultivos.asignaciones_vigentes_de_linea(uuid) TO arrancar_app;--> statement-breakpoint

-- Cuántas asignaciones vigentes tiene el movimiento de Bancos.
CREATE OR REPLACE FUNCTION cultivos.asignaciones_vigentes_de_movimiento(movimiento_id uuid)
RETURNS integer
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT count(*)::integer FROM cultivos.asignaciones a
   WHERE a.movimiento_bancario_id = movimiento_id AND a.estado = 'vigente'
     AND a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.asignaciones_vigentes_de_movimiento(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cultivos.asignaciones_vigentes_de_movimiento(uuid) TO arrancar_app;--> statement-breakpoint

-- Cuántas asignaciones vigentes tienen las líneas de un documento del libro (para anularlo o eliminarlo).
CREATE OR REPLACE FUNCTION cultivos.asignaciones_vigentes_de_documento(documento_id uuid)
RETURNS integer
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT count(*)::integer FROM cultivos.asignaciones a
   WHERE a.documento_de_compra_id = documento_id AND a.estado = 'vigente'
     AND a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.asignaciones_vigentes_de_documento(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cultivos.asignaciones_vigentes_de_documento(uuid) TO arrancar_app;--> statement-breakpoint

-- Cuánto está asignado en vigente a una línea o a un movimiento, para el candado de la suma: se lee sin la RLS de la
-- localidad porque otro operador pudo asignar a una localidad que este no ve y la suma no puede pasar del costo.
CREATE OR REPLACE FUNCTION cultivos.asignado_vigente(origen text, llave uuid)
RETURNS numeric
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT coalesce(sum(a.monto), 0) FROM cultivos.asignaciones a
   WHERE a.estado = 'vigente' AND a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND ((origen = 'linea_de_compra' AND a.linea_de_documento_id = llave)
       OR (origen = 'movimiento_bancario' AND a.movimiento_bancario_id = llave))
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.asignado_vigente(text, uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cultivos.asignado_vigente(text, uuid) TO arrancar_app;--> statement-breakpoint

-- Un ciclo con aplicaciones (CU-4) o asignaciones (CU-5, aunque estén anuladas) ya tiene movimientos: no se elimina.
CREATE OR REPLACE FUNCTION cultivos.ciclo_con_movimientos(ciclo uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM cultivos.costos_del_ciclo c WHERE c.ciclo_id = ciclo)
      OR EXISTS (SELECT 1 FROM cultivos.labores l WHERE l.ciclo_id = ciclo)
      OR EXISTS (SELECT 1 FROM cultivos.aplicaciones p WHERE p.ciclo_id = ciclo)
      OR EXISTS (SELECT 1 FROM cultivos.asignaciones a WHERE a.ciclo_id = ciclo)
      OR EXISTS (SELECT 1 FROM cultivos.renglones_de_presupuesto r WHERE r.ciclo_id = ciclo AND r.monto > 0)
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.ciclo_con_movimientos(uuid) FROM PUBLIC;--> statement-breakpoint

-- Un rubro con aplicaciones (CU-4) o asignaciones (CU-5) está en uso.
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
      OR EXISTS (SELECT 1 FROM cultivos.costos_del_ciclo c
                  WHERE c.rubro_id = rubro AND c.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid)
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.rubro_en_uso(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cultivos.rubro_en_uso(uuid) TO arrancar_app;--> statement-breakpoint

-- La auditoría de las asignaciones no se depura mientras exista la empresa: reclasifican gasto contable y sostienen el
-- costo de producción del ISR (Código Tributario arts. 47 y 112).
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES
  ('cultivos.asignaciones', 'Costos asignados a ciclos y a la bolsa común: reclasifican gasto contable y sostienen el costo de producción (Código Tributario arts. 47 y 112)')
ON CONFLICT DO NOTHING;
