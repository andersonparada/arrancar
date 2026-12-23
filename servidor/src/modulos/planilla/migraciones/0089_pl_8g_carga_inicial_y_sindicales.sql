ALTER TABLE "planilla"."descuentos_programados" DROP CONSTRAINT "descuentos_voluntario_con_autorizacion";--> statement-breakpoint
ALTER TABLE "planilla"."descuentos_programados" DROP CONSTRAINT "descuentos_constancia_segun_la_clase";--> statement-breakpoint
ALTER TABLE "planilla"."descuentos_programados" DROP CONSTRAINT "descuentos_dinero_de_la_caja";--> statement-breakpoint
ALTER TABLE "planilla"."descuentos_programados" ADD COLUMN "fecha_de_entrega_anterior" date;--> statement-breakpoint
ALTER TABLE "planilla"."descuentos_programados" ADD COLUMN "vale_de_entrega_anterior" text;--> statement-breakpoint
ALTER TABLE "planilla"."descuentos_programados" ADD CONSTRAINT "descuentos_entrega_anterior" CHECK (("planilla"."descuentos_programados"."fecha_de_entrega_anterior" is null or ("planilla"."descuentos_programados"."clase" = 'anticipo' and "planilla"."descuentos_programados"."forma_de_pago" is null))
      and ("planilla"."descuentos_programados"."vale_de_entrega_anterior" is null or ("planilla"."descuentos_programados"."fecha_de_entrega_anterior" is not null
        and char_length(trim("planilla"."descuentos_programados"."vale_de_entrega_anterior")) between 1 and 60)));--> statement-breakpoint
ALTER TABLE "planilla"."descuentos_programados" ADD CONSTRAINT "descuentos_voluntario_con_autorizacion" CHECK ("planilla"."descuentos_programados"."clase" not in ('prestamo_de_tercero', 'otro_voluntario') or "planilla"."descuentos_programados"."autorizacion_escrita");--> statement-breakpoint
ALTER TABLE "planilla"."descuentos_programados" ADD CONSTRAINT "descuentos_constancia_segun_la_clase" CHECK (coalesce(
        ("planilla"."descuentos_programados"."clase" = 'deuda_con_el_patrono' and (
            ("planilla"."descuentos_programados"."subtipo_de_deuda" = 'prestamo' and "planilla"."descuentos_programados"."constancia_tipo" = 'documento_firmado')
            or ("planilla"."descuentos_programados"."subtipo_de_deuda" = 'tienda_o_comisariato' and "planilla"."descuentos_programados"."constancia_tipo" = 'documento_de_venta' and "planilla"."descuentos_programados"."constancia_numero" is not null)
            or ("planilla"."descuentos_programados"."subtipo_de_deuda" = 'danos' and ("planilla"."descuentos_programados"."constancia_tipo" = 'aceptacion_escrita'
              or ("planilla"."descuentos_programados"."constancia_tipo" = 'sentencia' and "planilla"."descuentos_programados"."constancia_numero" is not null)))))
        or ("planilla"."descuentos_programados"."clase" = 'anticipo' and ("planilla"."descuentos_programados"."constancia_tipo" is null or "planilla"."descuentos_programados"."constancia_tipo" = 'documento_firmado'))
        or ("planilla"."descuentos_programados"."clase" = 'cuota_sindical' and "planilla"."descuentos_programados"."constancia_tipo" in ('solicitud_del_sindicato', 'autorizacion_del_trabajador'))
        or ("planilla"."descuentos_programados"."clase" in ('prestamo_de_tercero', 'otro_voluntario') and "planilla"."descuentos_programados"."constancia_tipo" = 'autorizacion_del_trabajador')
        or ("planilla"."descuentos_programados"."clase" in ('embargo_alimentos', 'embargo_comun') and "planilla"."descuentos_programados"."constancia_tipo" is null),
        false));--> statement-breakpoint
ALTER TABLE "planilla"."descuentos_programados" ADD CONSTRAINT "descuentos_dinero_de_la_caja" CHECK (("planilla"."descuentos_programados"."anulado_por_error" and "planilla"."descuentos_programados"."clase" = 'anticipo' and "planilla"."descuentos_programados"."movimiento_id" is null
        and "planilla"."descuentos_programados"."forma_de_pago" is distinct from 'efectivo_de_retiro' and "planilla"."descuentos_programados"."fecha_de_entrega_anterior" is null)
        = ("planilla"."descuentos_programados"."dinero_de_la_caja" is not null)
      and ("planilla"."descuentos_programados"."dinero_de_la_caja" is null or "planilla"."descuentos_programados"."dinero_de_la_caja" in ('no_salio', 'a_otra_persona')));