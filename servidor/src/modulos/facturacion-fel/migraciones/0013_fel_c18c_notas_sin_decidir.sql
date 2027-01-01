-- FEL-C18C: antes de apagar el módulo se avisa de las notas que la SAT rechazó y nadie ha decidido. Solo cuenta (una
-- cadena con varios rechazos vale una); no impide nada.
CREATE FUNCTION facturacion_fel.notas_rechazadas_sin_decidir(cuenta uuid)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
SET row_security = off
AS $$
  SELECT count(DISTINCT (s.empresa_id, s.recurso_dueno, s.documento_dueno_id))::integer
    FROM facturacion_fel.solicitudes s
    JOIN core.empresas e ON e.id = s.empresa_id
   WHERE e.cuenta_id = cuenta
     AND e.cuenta_id = nullif(current_setting('app.cuenta_id', true), '')::uuid
     AND s.operacion = 'emitir' AND s.clase = 'documento' AND s.tipo_dte IN ('NCRE', 'NDEB', 'NABN')
     AND s.estado = 'certificada' AND s.aceptacion = 'rechazada' AND s.anulado_en IS NULL
     AND s.rechazo_resuelto IS NULL
     AND NOT EXISTS (SELECT 1 FROM facturacion_fel.solicitudes n
                      WHERE n.recurso_dueno = s.recurso_dueno AND n.documento_dueno_id = s.documento_dueno_id
                        AND n.operacion = 'emitir' AND n.estado = 'certificada'
                        AND n.aceptacion IS DISTINCT FROM 'rechazada')
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION facturacion_fel.notas_rechazadas_sin_decidir(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION facturacion_fel.notas_rechazadas_sin_decidir(uuid) TO arrancar_app;
