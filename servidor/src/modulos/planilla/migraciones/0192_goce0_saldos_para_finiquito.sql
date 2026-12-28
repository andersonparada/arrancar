-- GOCE-0: el finiquito también lee los días de vacaciones gozados por adelantado que declara el saldo inicial. La función
-- cambia lo que devuelve, así que se reemplaza entera; sigue siendo `security definer`, sin `execute` para `public`, y la
-- empresa sale de `app.empresa_id`, nunca de un parámetro.
DROP FUNCTION planilla.saldos_para_finiquito(uuid[]);--> statement-breakpoint
CREATE FUNCTION planilla.saldos_para_finiquito(trabajadores uuid[])
RETURNS TABLE (
  trabajador_id uuid, fecha_de_corte date, dias_de_vacaciones_pendientes numeric,
  aguinaldo_pagado_del_periodo numeric, bono14_pagado_del_periodo numeric,
  aguinaldo_pendiente_periodo_anterior numeric, bono14_pendiente_periodo_anterior numeric,
  ordinario_desde_dic numeric, ordinario_desde_jul numeric, promedio_diario_de_vacaciones numeric,
  provision_aguinaldo numeric, provision_bono14 numeric, provision_vacaciones numeric,
  dias_suspendidos_desde_dic numeric, dias_suspendidos_desde_jul numeric, dias_gozados_a_cuenta numeric
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT s.trabajador_id, s.fecha_de_corte, s.dias_de_vacaciones_pendientes,
         s.aguinaldo_pagado_del_periodo, s.bono14_pagado_del_periodo,
         s.aguinaldo_pendiente_periodo_anterior, s.bono14_pendiente_periodo_anterior,
         s.ordinario_desde_dic, s.ordinario_desde_jul, s.promedio_diario_de_vacaciones,
         s.provision_aguinaldo, s.provision_bono14, s.provision_vacaciones,
         s.dias_suspendidos_desde_dic, s.dias_suspendidos_desde_jul, s.dias_gozados_a_cuenta
    FROM planilla.saldos_iniciales s
   WHERE s.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND s.trabajador_id = ANY (trabajadores)
   ORDER BY s.fecha_de_corte;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.saldos_para_finiquito(uuid[]) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.saldos_para_finiquito(uuid[]) TO arrancar_app;
