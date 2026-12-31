-- FEL-C18B: «Emitir otra nota» repite el documento que la SAT rechazó. Los contenidos no los lee nadie: esta función da
-- solo el documento, y solo de una solicitud de la empresa de la transacción que la SAT haya rechazado.
CREATE FUNCTION facturacion_fel.documento_rechazado_por_la_sat(la_solicitud uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
SET row_security = off
AS $$
  SELECT c.documento
    FROM facturacion_fel.solicitudes s
    JOIN facturacion_fel.contenidos_de_solicitud c ON c.solicitud_id = s.id
   WHERE s.id = la_solicitud AND s.operacion = 'emitir' AND s.aceptacion = 'rechazada'
     AND s.empresa_id = nullif(pg_catalog.current_setting('app.empresa_id', true), '')::uuid
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION facturacion_fel.documento_rechazado_por_la_sat(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION facturacion_fel.documento_rechazado_por_la_sat(uuid) TO arrancar_app;
