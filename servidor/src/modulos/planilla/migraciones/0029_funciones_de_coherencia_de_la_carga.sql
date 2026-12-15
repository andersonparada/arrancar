-- PL-13, PARA REVISION DE SEGURIDAD: la revision del cierre de la carga inicial avisa de saldos incoherentes sin mostrar
-- dinero, y quien cierra puede no ver todas las localidades ni grupos de pago (RLS por alcance). Estas dos funciones
-- corren con los permisos del dueño de las tablas, solo sobre la empresa de la transaccion (app.empresa_id, nunca un
-- parametro) y no devuelven nombres ni montos: una devuelve, por relacion, banderas verdadero/falso; la otra, la suma de
-- cada provision, que la empresa decide si muestra con la configuracion «planilla.carga_inicial.montos_en_revision».

-- Una fila por saldo inicial de la empresa, con las banderas de lo que parece incoherente (§29).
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
  con_isr boolean
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT s.trabajador_id,
         (s.ordinario_desde_dic > 0 OR s.ordinario_desde_jul > 0)
           AND s.provision_aguinaldo = 0 AND s.provision_bono14 = 0
           AND s.provision_vacaciones = 0 AND s.provision_indemnizacion = 0,
         s.aguinaldo_pendiente_periodo_anterior = 0,
         s.bono14_pendiente_periodo_anterior = 0,
         s.dias_de_vacaciones_pendientes > 0 AND s.promedio_diario_de_vacaciones = 0,
         s.dias_de_vacaciones_pendientes > tope_de_dias,
         r.fecha_de_inicio <= (corte - interval '6 months')::date AND s.promedio_ultimos6_meses = 0,
         s.provision_indemnizacion > 0,
         s.isr_retenido_en_el_anio > 0
    FROM planilla.saldos_iniciales s
    JOIN planilla.relaciones_laborales r ON r.id = s.relacion_id AND r.empresa_id = s.empresa_id
   WHERE s.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid;
$$;
--> statement-breakpoint
-- La suma de cada provision de todos los saldos de la empresa y cuantos saldos hay (nunca por persona).
CREATE FUNCTION planilla.totales_de_provisiones_iniciales()
RETURNS TABLE (saldos integer, aguinaldo numeric, bono_14 numeric, vacaciones numeric, indemnizacion numeric)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT count(*)::integer,
         coalesce(sum(s.provision_aguinaldo), 0),
         coalesce(sum(s.provision_bono14), 0),
         coalesce(sum(s.provision_vacaciones), 0),
         coalesce(sum(s.provision_indemnizacion), 0)
    FROM planilla.saldos_iniciales s
   WHERE s.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION planilla.coherencia_de_saldos_iniciales(date, numeric) FROM PUBLIC;
--> statement-breakpoint
REVOKE ALL ON FUNCTION planilla.totales_de_provisiones_iniciales() FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.coherencia_de_saldos_iniciales(date, numeric) TO arrancar_app;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.totales_de_provisiones_iniciales() TO arrancar_app;
--> statement-breakpoint
-- Las variables auditadas de Planilla dejan su entrada «configurar» en `planilla.configuracion` (valor anterior y nuevo):
-- quien cambia lo que la revision muestra o como se parte la contabilidad debe poder probarse. No se depura mientras
-- exista la empresa. Corre como dueño, asi que puede escribir en el catalogo del core.
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES
  ('planilla.configuracion', 'Las variables auditadas de Planilla cambian cálculos legales, controles y la partida contable de las provisiones; su rastro se conserva mientras exista la empresa')
ON CONFLICT DO NOTHING;
