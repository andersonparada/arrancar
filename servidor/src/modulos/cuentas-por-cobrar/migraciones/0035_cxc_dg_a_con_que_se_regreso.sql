ALTER TABLE "cuentas_por_cobrar"."cobros" ADD COLUMN "devuelto_con" text;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."pagos_de_venta" ADD COLUMN "devuelto_con" text;--> statement-breakpoint
-- Datos existentes: de una venta sin caja ya anulada no se sabe con qué se devolvió lo que no era efectivo ni cheque.
UPDATE "cuentas_por_cobrar"."pagos_de_venta" p SET "devuelto_con" = CASE WHEN m.es_efectivo THEN 'efectivo'
  WHEN m.clave_de_sistema = 'cheque' THEN 'mismo_cheque' ELSE 'otro' END
FROM "cuentas_por_cobrar"."medios_de_pago" m
WHERE m.id = p.medio_id AND p.clase_de_caja = 'directa' AND NOT p.vigente;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."cobros" ADD CONSTRAINT "cobros_devuelto_con" CHECK ("cuentas_por_cobrar"."cobros"."devuelto_con" is null or "cuentas_por_cobrar"."cobros"."devuelto_con" in ('efectivo', 'mismo_cheque', 'transferencia', 'tarjeta', 'cheque_de_la_empresa', 'otro', 'no_se_cobro'));--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."cobros" ADD CONSTRAINT "cobros_devuelto_con_solo_del_directo" CHECK ("cuentas_por_cobrar"."cobros"."devuelto_con" is null or ("cuentas_por_cobrar"."cobros"."forma" = 'directo' and "cuentas_por_cobrar"."cobros"."estado" = 'anulado'));--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."pagos_de_venta" ADD CONSTRAINT "pagos_de_venta_devuelto_con" CHECK ("cuentas_por_cobrar"."pagos_de_venta"."devuelto_con" is null or "cuentas_por_cobrar"."pagos_de_venta"."devuelto_con" in ('efectivo', 'mismo_cheque', 'transferencia', 'tarjeta', 'cheque_de_la_empresa', 'otro', 'no_se_cobro'));--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."pagos_de_venta" ADD CONSTRAINT "pagos_de_venta_devuelto_con_segun_la_vigencia" CHECK (("cuentas_por_cobrar"."pagos_de_venta"."devuelto_con" is not null) = ("cuentas_por_cobrar"."pagos_de_venta"."clase_de_caja" = 'directa' and not "cuentas_por_cobrar"."pagos_de_venta"."vigente"));