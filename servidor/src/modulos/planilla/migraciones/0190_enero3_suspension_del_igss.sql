-- ENERO-3: el finiquito necesita saber cuál suspensión es del IGSS, porque a sueldo fijo su primer día lo paga el patrono.
DROP FUNCTION planilla.ausencias_para_finiquito(uuid[]);--> statement-breakpoint
CREATE FUNCTION planilla.ausencias_para_finiquito(trabajadores uuid[])
RETURNS TABLE (trabajador_id uuid, fecha date, cantidad numeric, suspension boolean, igss boolean, fecha_ancla date)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT n.trabajador_id, n.fecha, n.cantidad,
         coalesce(n.motivo_de_ausencia IN ('suspension_igss', 'suspension_sin_cobertura_igss'), false),
         coalesce(n.motivo_de_ausencia = 'suspension_igss', false),
         g.fecha_ancla
    FROM planilla.novedades n
    JOIN planilla.grupos_de_pago g ON g.id = n.grupo_de_pago_id
   WHERE n.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND n.trabajador_id = ANY (trabajadores)
     AND n.estado = 'vigente'
     AND (n.clase IN ('dias', 'horas_ordinarias', 'unidades')
          OR (n.clase = 'ausencia'
              AND n.motivo_de_ausencia IN ('suspension_igss', 'suspension_sin_cobertura_igss', 'permiso_con_goce')))
   ORDER BY n.fecha, n.id;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.ausencias_para_finiquito(uuid[]) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.ausencias_para_finiquito(uuid[]) TO arrancar_app;
