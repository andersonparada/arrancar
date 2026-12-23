-- PL-8g (§37.20, punto 11): lo voluntario y lo sindical lleva constancia; lo anterior sin ella se completa antes.
DO $$
DECLARE
  faltan integer;
BEGIN
  SELECT count(*) INTO faltan FROM planilla.descuentos_programados
   WHERE clase IN ('cuota_sindical', 'prestamo_de_tercero', 'otro_voluntario') AND constancia_tipo IS NULL;
  IF faltan > 0 THEN
    RAISE EXCEPTION 'Hay % descuentos voluntarios o sindicales sin constancia: complételos antes de actualizar', faltan;
  END IF;
END;
$$;
--> statement-breakpoint
ALTER TABLE "planilla"."descuentos_programados" DROP CONSTRAINT "descuentos_constancia_segun_la_clase";--> statement-breakpoint
ALTER TABLE "planilla"."descuentos_programados" ADD CONSTRAINT "descuentos_constancia_segun_la_clase" CHECK (coalesce(
        ("planilla"."descuentos_programados"."clase" = 'deuda_con_el_patrono' and (
            ("planilla"."descuentos_programados"."subtipo_de_deuda" = 'prestamo' and "planilla"."descuentos_programados"."constancia_tipo" = 'documento_firmado')
            or ("planilla"."descuentos_programados"."subtipo_de_deuda" = 'tienda_o_comisariato' and "planilla"."descuentos_programados"."constancia_tipo" = 'documento_de_venta' and "planilla"."descuentos_programados"."constancia_numero" is not null)
            or ("planilla"."descuentos_programados"."subtipo_de_deuda" = 'danos' and ("planilla"."descuentos_programados"."constancia_tipo" = 'aceptacion_escrita'
              or ("planilla"."descuentos_programados"."constancia_tipo" = 'sentencia' and "planilla"."descuentos_programados"."constancia_numero" is not null)))))
        or ("planilla"."descuentos_programados"."clase" = 'anticipo' and ("planilla"."descuentos_programados"."constancia_tipo" is null or "planilla"."descuentos_programados"."constancia_tipo" = 'documento_firmado'))
        or ("planilla"."descuentos_programados"."clase" = 'cuota_sindical' and "planilla"."descuentos_programados"."constancia_tipo" = 'solicitud_del_sindicato')
        or ("planilla"."descuentos_programados"."clase" in ('prestamo_de_tercero', 'otro_voluntario') and "planilla"."descuentos_programados"."constancia_tipo" = 'autorizacion_del_trabajador')
        or ("planilla"."descuentos_programados"."clase" in ('embargo_alimentos', 'embargo_comun') and "planilla"."descuentos_programados"."constancia_tipo" is null),
        false));