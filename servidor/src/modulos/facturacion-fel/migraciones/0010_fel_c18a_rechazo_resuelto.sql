ALTER TABLE "facturacion_fel"."solicitudes" ADD COLUMN "rechazo_resuelto" text;--> statement-breakpoint
ALTER TABLE "facturacion_fel"."solicitudes" ADD COLUMN "sustituta_externa" text;--> statement-breakpoint
ALTER TABLE "facturacion_fel"."solicitudes" ADD CONSTRAINT "solicitudes_rechazo_resuelto" CHECK ("facturacion_fel"."solicitudes"."rechazo_resuelto" is null or ("facturacion_fel"."solicitudes"."aceptacion" is not distinct from 'rechazada'
        and "facturacion_fel"."solicitudes"."rechazo_resuelto" in ('sustituida_fuera', 'venta_anulada', 'cierre_con_motivo')));--> statement-breakpoint
ALTER TABLE "facturacion_fel"."solicitudes" ADD CONSTRAINT "solicitudes_sustituta_externa" CHECK (("facturacion_fel"."solicitudes"."sustituta_externa" is not null) = ("facturacion_fel"."solicitudes"."rechazo_resuelto" is not distinct from 'sustituida_fuera'));--> statement-breakpoint
-- FEL-C18A: la rechazada ya resuelta (sustituida por fuera, venta anulada o cierre con motivo) deja de impedir apagar el
-- módulo. Lo demás sigue como en la 0009.
CREATE OR REPLACE FUNCTION facturacion_fel.empresas_con_solicitudes_sin_resolver(cuenta uuid)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
SET row_security = off
AS $$
  SELECT count(DISTINCT s.empresa_id)::integer
    FROM facturacion_fel.solicitudes s
    JOIN core.empresas e ON e.id = s.empresa_id
   WHERE e.cuenta_id = cuenta
     AND e.cuenta_id = nullif(current_setting('app.cuenta_id', true), '')::uuid
     AND s.clase = 'documento'
     AND (s.estado IN ('pendiente', 'enviando', 'incierta', 'recibida', 'en_revision')
       OR (s.estado IN ('certificada', 'rechazada') AND s.entregada_al_dueno_en IS NULL)
       OR (s.recurso_dueno = 'cuentas-por-cobrar.ventas' AND s.aceptacion = 'rechazada' AND s.anulado_en IS NULL
         AND s.rechazo_resuelto IS NULL
         AND NOT EXISTS (SELECT 1 FROM facturacion_fel.solicitudes n
                          WHERE n.recurso_dueno = s.recurso_dueno AND n.documento_dueno_id = s.documento_dueno_id
                            AND n.operacion = 'emitir' AND n.estado = 'certificada' AND n.creado_en > s.creado_en)))
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION facturacion_fel.empresas_con_solicitudes_sin_resolver(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION facturacion_fel.empresas_con_solicitudes_sin_resolver(uuid) TO arrancar_app;
