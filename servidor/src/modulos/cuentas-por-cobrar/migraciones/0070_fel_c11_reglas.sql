-- FEL-C11: el aviso de antes de declarar cuenta solo las anulaciones; los trámites de devolución son otra cosa.
CREATE OR REPLACE FUNCTION cuentas_por_cobrar.anulaciones_en_tramite(inicio date, fin date)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
SET row_security = off
AS $$
  SELECT count(*)::integer
    FROM cuentas_por_cobrar.tramites_fel t
    JOIN cuentas_por_cobrar.ventas v ON v.id = t.venta_id AND v.empresa_id = t.empresa_id
    JOIN cuentas_por_cobrar.certificaciones_fel c ON c.id = v.certificacion_id AND c.empresa_id = v.empresa_id
   WHERE t.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND t.clase = 'anular_venta'
     AND t.estado IN ('en_tramite', 'esperando_confirmacion')
     AND c.fecha_de_emision BETWEEN inicio AND fin
$$;
