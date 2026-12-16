-- PL-FT (docs/modulos/diseno-planilla.md §23.4.3 y §26.7): lo que la empresa declaró en el saldo inicial de la relación
-- anterior al sistema, sin limitar por alcance de localidad o grupo (como `cadena_para_finiquito`). El finiquito lo lee
-- para las vacaciones pendientes, lo ya pagado y lo pendiente del aguinaldo y el Bono 14, la base de la parte anterior al
-- corte y las provisiones. La empresa sale de `app.empresa_id`, nunca de un parámetro; una fila por saldo.
CREATE FUNCTION planilla.saldos_para_finiquito(trabajadores uuid[])
RETURNS TABLE (
  trabajador_id uuid, fecha_de_corte date, dias_de_vacaciones_pendientes numeric,
  aguinaldo_pagado_del_periodo numeric, bono14_pagado_del_periodo numeric,
  aguinaldo_pendiente_periodo_anterior numeric, bono14_pendiente_periodo_anterior numeric,
  ordinario_desde_dic numeric, ordinario_desde_jul numeric, promedio_diario_de_vacaciones numeric,
  provision_aguinaldo numeric, provision_bono14 numeric, provision_vacaciones numeric
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT s.trabajador_id, s.fecha_de_corte, s.dias_de_vacaciones_pendientes,
         s.aguinaldo_pagado_del_periodo, s.bono14_pagado_del_periodo,
         s.aguinaldo_pendiente_periodo_anterior, s.bono14_pendiente_periodo_anterior,
         s.ordinario_desde_dic, s.ordinario_desde_jul, s.promedio_diario_de_vacaciones,
         s.provision_aguinaldo, s.provision_bono14, s.provision_vacaciones
    FROM planilla.saldos_iniciales s
   WHERE s.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND s.trabajador_id = ANY (trabajadores)
   ORDER BY s.fecha_de_corte;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.saldos_para_finiquito(uuid[]) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.saldos_para_finiquito(uuid[]) TO arrancar_app;
