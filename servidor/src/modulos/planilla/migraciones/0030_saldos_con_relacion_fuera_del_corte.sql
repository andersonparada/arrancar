-- PL-13, PARA REVISION DE SEGURIDAD: corrige la funcion de 0025. Al cambiar la fecha de inicio de la empresa con la carga
-- abierta, no solo cuentan los saldos de una relacion iniciada desde la fecha nueva: tambien los de una relacion que ya
-- habia terminado antes del corte nuevo (fecha_de_fin < desde - 1), que CrearSaldoInicial rechazaria. Mismas garantias:
-- solo app.empresa_id, solo un conteo, sin execute para public.
CREATE OR REPLACE FUNCTION planilla.contar_saldos_iniciales_desde(desde date)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT count(*)::integer
    FROM planilla.saldos_iniciales s
    JOIN planilla.relaciones_laborales r ON r.id = s.relacion_id AND r.empresa_id = s.empresa_id
   WHERE s.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND (r.fecha_de_inicio >= desde OR r.fecha_de_fin < desde - 1);
$$;
