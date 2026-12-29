-- Ligar una factura a lo que llegó pide las tres cosas: recibir, registrar en el libro y ver costos (ME-LLEGO §10).
-- Dar de baja no lo recibe nadie: solo el acceso total.
INSERT INTO "core"."rol_permisos" ("rol_id", "permiso")
SELECT "rol_id", 'inventarios.entradas-por-facturar.ligar' FROM "core"."rol_permisos"
WHERE "permiso" IN ('inventarios.recepciones.crear', 'libro-de-compras.documentos.crear', 'inventarios.costos.ver')
GROUP BY "rol_id" HAVING count(DISTINCT "permiso") = 3
ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO "core"."usuario_permisos" ("cuenta_id", "usuario_id", "permiso")
SELECT "cuenta_id", "usuario_id", 'inventarios.entradas-por-facturar.ligar' FROM "core"."usuario_permisos"
WHERE "permiso" IN ('inventarios.recepciones.crear', 'libro-de-compras.documentos.crear', 'inventarios.costos.ver')
GROUP BY "cuenta_id", "usuario_id" HAVING count(DISTINCT "permiso") = 3
ON CONFLICT DO NOTHING;
--> statement-breakpoint
-- Las bajas de mercadería por facturar quitan una deuda: su rastro se conserva mientras exista la empresa.
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES ('inventarios.bajas-por-facturar', 'Deja quién quitó una deuda de mercadería que no se facturó y por qué.')
ON CONFLICT DO NOTHING;
--> statement-breakpoint
-- Cuántas entradas esperan todavía su factura: lo ligado y lo dado de baja ya no esperan.
CREATE OR REPLACE FUNCTION inventarios.entradas_por_facturar_pendientes(la_cuenta uuid) RETURNS integer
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
            + coalesce((
              SELECT sum(l.cantidad) FROM inventarios.renglones_de_facturas_de_entradas l
              WHERE l.movimiento_id = m.id AND l.vigente), 0)
            + coalesce((
              SELECT sum(c.cantidad) FROM inventarios.cierres_de_entradas_por_facturar c
              WHERE c.movimiento_id = m.id AND c.vigente), 0)
      )
    )
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION inventarios.entradas_por_facturar_pendientes(uuid) FROM public;
