ALTER TABLE "cuentas_por_cobrar"."ventas" DROP CONSTRAINT "ventas_numero_impreso_es_el_numero";--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."ventas" ADD CONSTRAINT "ventas_numero_impreso_es_el_numero" CHECK ("cuentas_por_cobrar"."ventas"."numero_impreso" is null or "cuentas_por_cobrar"."ventas"."numero_impreso" ~ ('-0*' || "cuentas_por_cobrar"."ventas"."numero"::text || '$'));--> statement-breakpoint
ALTER POLICY "alcance_cuentas_por_cobrar_cajas" ON "cuentas_por_cobrar"."autorizaciones_de_caja" TO arrancar_app USING (('cuentas-por-cobrar.cajas' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or caja_id in (
      select a.caja_id from cuentas_por_cobrar.accesos_a_cajas a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) or (caja_id in (select c.id from cuentas_por_cobrar.cajas c where c.clase = 'directa') and solicitada_por = (select nullif(current_setting('app.usuario_id', true), '')::uuid))) WITH CHECK (('cuentas-por-cobrar.cajas' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or caja_id in (
      select a.caja_id from cuentas_por_cobrar.accesos_a_cajas a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) or (caja_id in (select c.id from cuentas_por_cobrar.cajas c where c.clase = 'directa') and solicitada_por = (select nullif(current_setting('app.usuario_id', true), '')::uuid)));