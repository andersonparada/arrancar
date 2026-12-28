-- PL-20a-1: los días suspendidos del saldo inicial (nulos si nadie los declaró) y los avisos de la carga. Las dos
-- funciones cambian lo que devuelven, así que se reemplazan enteras; siguen siendo `security definer`, sin `execute`
-- para `public`, y la empresa sale de `app.empresa_id`, nunca de un parámetro.
DROP FUNCTION planilla.saldos_para_finiquito(uuid[]);--> statement-breakpoint
CREATE FUNCTION planilla.saldos_para_finiquito(trabajadores uuid[])
RETURNS TABLE (
  trabajador_id uuid, fecha_de_corte date, dias_de_vacaciones_pendientes numeric,
  aguinaldo_pagado_del_periodo numeric, bono14_pagado_del_periodo numeric,
  aguinaldo_pendiente_periodo_anterior numeric, bono14_pendiente_periodo_anterior numeric,
  ordinario_desde_dic numeric, ordinario_desde_jul numeric, promedio_diario_de_vacaciones numeric,
  provision_aguinaldo numeric, provision_bono14 numeric, provision_vacaciones numeric,
  dias_suspendidos_desde_dic numeric, dias_suspendidos_desde_jul numeric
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
         s.dias_suspendidos_desde_dic, s.dias_suspendidos_desde_jul
    FROM planilla.saldos_iniciales s
   WHERE s.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND s.trabajador_id = ANY (trabajadores)
   ORDER BY s.fecha_de_corte;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.saldos_para_finiquito(uuid[]) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.saldos_para_finiquito(uuid[]) TO arrancar_app;--> statement-breakpoint

-- La provisión declarada se compara con la doceava parte de lo ordinario menos lo ya pagado del período, con un margen
-- de Q1.00 por los redondeos de cada planilla del sistema anterior. Sin ordinario lo dice el otro aviso, y sin ninguna
-- provisión, el de «saldo sin provisiones».
DROP FUNCTION planilla.coherencia_de_saldos_iniciales(date, numeric);--> statement-breakpoint
CREATE FUNCTION planilla.coherencia_de_saldos_iniciales(corte date, tope_de_dias numeric)
RETURNS TABLE (
  trabajador_id uuid,
  sin_provisiones boolean,
  sin_aguinaldo_pendiente boolean,
  sin_bono_14_pendiente boolean,
  vacaciones_sin_promedio boolean,
  vacaciones_sobre_el_tope boolean,
  sin_promedio_de_seis_meses boolean,
  con_indemnizacion boolean,
  con_isr boolean,
  ordinario_dic_en_cero boolean,
  ordinario_jul_en_cero boolean,
  provision_aguinaldo_no_cuadra boolean,
  provision_bono_14_no_cuadra boolean,
  dias_suspendidos_sin_declarar boolean
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT s.trabajador_id,
         (s.ordinario_desde_dic > 0 OR s.ordinario_desde_jul > 0) AND p.sin_ninguna,
         s.aguinaldo_pendiente_periodo_anterior = 0,
         s.bono14_pendiente_periodo_anterior = 0,
         s.dias_de_vacaciones_pendientes > 0 AND s.promedio_diario_de_vacaciones = 0,
         s.dias_de_vacaciones_pendientes > tope_de_dias,
         r.fecha_de_inicio <= (corte - interval '6 months')::date AND s.promedio_ultimos6_meses = 0,
         s.provision_indemnizacion > 0,
         s.isr_retenido_en_el_anio > 0,
         s.ordinario_desde_dic = 0,
         s.ordinario_desde_jul = 0,
         s.ordinario_desde_dic > 0 AND NOT p.sin_ninguna
           AND abs(s.provision_aguinaldo
                   - greatest(round(s.ordinario_desde_dic / 12, 2) - s.aguinaldo_pagado_del_periodo, 0)) > 1,
         s.ordinario_desde_jul > 0 AND NOT p.sin_ninguna
           AND abs(s.provision_bono14
                   - greatest(round(s.ordinario_desde_jul / 12, 2) - s.bono14_pagado_del_periodo, 0)) > 1,
         s.dias_suspendidos_desde_dic IS NULL OR s.dias_suspendidos_desde_jul IS NULL
    FROM planilla.saldos_iniciales s
    JOIN planilla.relaciones_laborales r ON r.id = s.relacion_id AND r.empresa_id = s.empresa_id
   CROSS JOIN LATERAL (
     SELECT s.provision_aguinaldo = 0 AND s.provision_bono14 = 0
            AND s.provision_vacaciones = 0 AND s.provision_indemnizacion = 0 AS sin_ninguna
   ) p
   WHERE s.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid;
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION planilla.coherencia_de_saldos_iniciales(date, numeric) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.coherencia_de_saldos_iniciales(date, numeric) TO arrancar_app;
