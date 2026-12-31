-- FEL-C14: la factura que la SAT rechazó y ninguna otra sustituyó también está sin resolver (§8.6, «lista que no se
-- apaga»): con el módulo apagado no habría cómo sustituirla. Cuenta también si la sustituta falló en el certificador.
-- Las notas no: no se sustituyen y bloquearían el apagado para siempre.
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
         AND NOT EXISTS (SELECT 1 FROM facturacion_fel.solicitudes n
                          WHERE n.recurso_dueno = s.recurso_dueno AND n.documento_dueno_id = s.documento_dueno_id
                            AND n.operacion = 'emitir' AND n.estado = 'certificada' AND n.creado_en > s.creado_en)))
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION facturacion_fel.empresas_con_solicitudes_sin_resolver(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION facturacion_fel.empresas_con_solicitudes_sin_resolver(uuid) TO arrancar_app;
