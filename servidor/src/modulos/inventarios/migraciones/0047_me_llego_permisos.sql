-- Quien veía o recibía en «Por recibir» puede ver y anotar lo que llega sin factura, por rol o por permiso directo.
INSERT INTO "core"."rol_permisos" ("rol_id", "permiso")
SELECT DISTINCT "rol_id", 'inventarios.entradas-por-facturar.ver' FROM "core"."rol_permisos" WHERE "permiso" = 'inventarios.recepciones.ver'
ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO "core"."usuario_permisos" ("cuenta_id", "usuario_id", "permiso")
SELECT DISTINCT "cuenta_id", "usuario_id", 'inventarios.entradas-por-facturar.ver' FROM "core"."usuario_permisos" WHERE "permiso" = 'inventarios.recepciones.ver'
ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO "core"."rol_permisos" ("rol_id", "permiso")
SELECT DISTINCT "rol_id", 'inventarios.entradas-por-facturar.crear' FROM "core"."rol_permisos" WHERE "permiso" = 'inventarios.recepciones.crear'
ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO "core"."usuario_permisos" ("cuenta_id", "usuario_id", "permiso")
SELECT DISTINCT "cuenta_id", "usuario_id", 'inventarios.entradas-por-facturar.crear' FROM "core"."usuario_permisos" WHERE "permiso" = 'inventarios.recepciones.crear'
ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO "core"."rol_permisos" ("rol_id", "permiso")
SELECT DISTINCT "rol_id", 'inventarios.entradas-por-facturar.devolver' FROM "core"."rol_permisos" WHERE "permiso" = 'inventarios.recepciones.crear'
ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO "core"."usuario_permisos" ("cuenta_id", "usuario_id", "permiso")
SELECT DISTINCT "cuenta_id", "usuario_id", 'inventarios.entradas-por-facturar.devolver' FROM "core"."usuario_permisos" WHERE "permiso" = 'inventarios.recepciones.crear'
ON CONFLICT DO NOTHING;
--> statement-breakpoint
-- Cuántas entradas esperan su factura en la cuenta: lo pregunta quien va a apagar un módulo (ve todas las empresas).
CREATE FUNCTION inventarios.entradas_por_facturar_pendientes(la_cuenta uuid) RETURNS integer
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT count(*)::integer FROM inventarios.documentos d
  WHERE d.cuenta_id = la_cuenta AND d.clase = 'entrada_por_facturar' AND d.estado = 'vigente'
    AND (
      NOT EXISTS (SELECT 1 FROM inventarios.movimientos m WHERE m.documento_id = d.id)
      OR EXISTS (
        SELECT 1 FROM inventarios.movimientos m
        WHERE m.documento_id = d.id AND m.vigente AND m.tipo = 'entrada'
          AND m.cantidad > coalesce((
            SELECT sum(-s.cantidad) FROM inventarios.movimientos s
            JOIN inventarios.documentos o ON o.id = s.documento_id
            WHERE s.movimiento_de_origen_id = m.id AND s.vigente AND o.estado = 'vigente'
              AND o.clase = 'devolucion_por_facturar'), 0)
      )
    )
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION inventarios.entradas_por_facturar_pendientes(uuid) FROM public;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION inventarios.entradas_por_facturar_pendientes(uuid) TO arrancar_app;
