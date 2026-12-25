-- CU-5g: lo marcado «ya está contado» gasta el mismo disponible de la línea que una asignación y la protege igual
-- (`docs/modulos/diseno-cultivos.md`, «CU-5g hecho»). Mismas firmas, así las funciones conservan sus permisos.
CREATE OR REPLACE FUNCTION cultivos.asignaciones_vigentes_de_linea(linea_id uuid)
RETURNS integer
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT count(*)::integer FROM (
    SELECT 1 FROM cultivos.asignaciones a
     WHERE a.linea_de_documento_id = linea_id AND a.estado = 'vigente' AND a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
    UNION ALL
    SELECT 1 FROM cultivos.compras_ya_contadas c
     WHERE c.linea_de_documento_id = linea_id AND c.estado = 'vigente' AND c.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
  ) t
$$;--> statement-breakpoint
CREATE OR REPLACE FUNCTION cultivos.asignaciones_vigentes_de_documento(documento_id uuid)
RETURNS integer
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT count(*)::integer FROM (
    SELECT 1 FROM cultivos.asignaciones a
     WHERE a.documento_de_compra_id = documento_id AND a.estado = 'vigente' AND a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
    UNION ALL
    SELECT 1 FROM cultivos.compras_ya_contadas c
     WHERE c.documento_de_compra_id = documento_id AND c.estado = 'vigente' AND c.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
  ) t
$$;--> statement-breakpoint
CREATE OR REPLACE FUNCTION cultivos.asignado_vigente(origen text, llave uuid)
RETURNS numeric
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT coalesce(sum(t.monto), 0) FROM (
    SELECT a.monto FROM cultivos.asignaciones a
     WHERE a.estado = 'vigente' AND a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       AND ((asignado_vigente.origen = 'linea_de_compra' AND a.linea_de_documento_id = llave)
         OR (asignado_vigente.origen = 'movimiento_bancario' AND a.movimiento_bancario_id = llave))
    UNION ALL
    SELECT c.monto FROM cultivos.compras_ya_contadas c
     WHERE c.estado = 'vigente' AND c.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       AND asignado_vigente.origen = 'linea_de_compra' AND c.linea_de_documento_id = llave
  ) t
$$;--> statement-breakpoint
CREATE OR REPLACE FUNCTION cultivos.iva_asignado_vigente(linea uuid)
RETURNS numeric
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT coalesce(sum(t.iva_no_acreditable), 0) FROM (
    SELECT a.iva_no_acreditable FROM cultivos.asignaciones a
     WHERE a.estado = 'vigente' AND a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid AND a.linea_de_documento_id = linea
    UNION ALL
    SELECT c.iva_no_acreditable FROM cultivos.compras_ya_contadas c
     WHERE c.estado = 'vigente' AND c.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid AND c.linea_de_documento_id = linea
  ) t
$$;--> statement-breakpoint
CREATE OR REPLACE FUNCTION cultivos.proteger_documento_con_asignaciones() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM cultivos.asignaciones a
              WHERE a.documento_de_compra_id = NEW.id AND a.empresa_id = NEW.empresa_id AND a.estado = 'vigente')
     OR EXISTS (SELECT 1 FROM cultivos.compras_ya_contadas c
              WHERE c.documento_de_compra_id = NEW.id AND c.empresa_id = NEW.empresa_id AND c.estado = 'vigente') THEN
    RAISE EXCEPTION 'documento_con_asignaciones' USING ERRCODE = 'AR011';
  END IF;
  RETURN NULL;
END $$;--> statement-breakpoint
CREATE OR REPLACE FUNCTION cultivos.proteger_linea_con_asignaciones() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('cultivos.asignaciones:linea_de_compra:' || NEW.id::text, 0));
  IF EXISTS (SELECT 1 FROM cultivos.asignaciones a
              WHERE a.documento_de_compra_id = NEW.documento_id AND a.linea_de_documento_id = NEW.id AND a.empresa_id = NEW.empresa_id AND a.estado = 'vigente')
     OR EXISTS (SELECT 1 FROM cultivos.compras_ya_contadas c
              WHERE c.documento_de_compra_id = NEW.documento_id AND c.linea_de_documento_id = NEW.id AND c.empresa_id = NEW.empresa_id AND c.estado = 'vigente') THEN
    RAISE EXCEPTION 'linea_con_asignaciones' USING ERRCODE = 'AR011';
  END IF;
  RETURN NULL;
END $$;--> statement-breakpoint
-- La auditoría de deshacer una marca no se depura: la marca reclasifica gasto contable.
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES
  ('cultivos.compras-ya-contadas', 'Compras marcadas como ya contadas en un saldo inicial: reclasifican gasto contable (Código Tributario arts. 47 y 112)')
ON CONFLICT DO NOTHING;
