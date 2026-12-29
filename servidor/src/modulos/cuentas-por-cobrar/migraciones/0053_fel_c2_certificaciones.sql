ALTER TABLE "cuentas_por_cobrar"."certificaciones_fel" DROP CONSTRAINT "certificaciones_fel_devolucion_solo_transcrita";--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."certificaciones_fel" DROP CONSTRAINT "certificaciones_fel_nota_solo_en_devolucion";--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."certificaciones_fel" DROP CONSTRAINT "certificaciones_fel_origen_valido";--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."certificaciones_fel" DROP CONSTRAINT "certificaciones_fel_tipo_dte_valido";--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."certificaciones_fel" DROP CONSTRAINT "certificaciones_fel_nacen_sin_verificar";--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."certificaciones_fel" DROP CONSTRAINT "certificaciones_fel_estado_sat_valido";--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."certificaciones_fel" ADD COLUMN "captura" text DEFAULT 'automatica' NOT NULL;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."ventas" ADD COLUMN "clase_de_receptor" text;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."ventas" ADD COLUMN "nombre_del_receptor" text;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."ventas" ADD COLUMN "fecha_de_emision" date;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."certificaciones_fel" ADD CONSTRAINT "certificaciones_fel_nota_segun_origen" CHECK (case "cuentas_por_cobrar"."certificaciones_fel"."origen"
      when 'devolucion' then "cuentas_por_cobrar"."certificaciones_fel"."tipo_dte" in ('NCRE', 'NABN')
      when 'nota_de_venta' then "cuentas_por_cobrar"."certificaciones_fel"."tipo_dte" in ('NCRE', 'NDEB')
      else "cuentas_por_cobrar"."certificaciones_fel"."tipo_dte" not in ('NCRE', 'NABN', 'NDEB')
    end);--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."certificaciones_fel" ADD CONSTRAINT "certificaciones_fel_captura_valida" CHECK ("cuentas_por_cobrar"."certificaciones_fel"."captura" in ('automatica', 'manual'));--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."certificaciones_fel" ADD CONSTRAINT "certificaciones_fel_manual_del_certificador" CHECK ("cuentas_por_cobrar"."certificaciones_fel"."captura" <> 'manual' or "cuentas_por_cobrar"."certificaciones_fel"."medio" = 'certificador');--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."certificaciones_fel" ADD CONSTRAINT "certificaciones_fel_origen_valido" CHECK ("cuentas_por_cobrar"."certificaciones_fel"."origen" in ('venta_formal', 'venta_de_control', 'regularizacion', 'devolucion', 'nota_de_venta'));--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."certificaciones_fel" ADD CONSTRAINT "certificaciones_fel_tipo_dte_valido" CHECK ("cuentas_por_cobrar"."certificaciones_fel"."tipo_dte" in ('FACT', 'FCAM', 'FPEQ', 'FCAP', 'FARP', 'FCRP', 'FPEC', 'FCPC', 'RECI', 'NCRE', 'NABN', 'NDEB'));--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."certificaciones_fel" ADD CONSTRAINT "certificaciones_fel_nacen_sin_verificar" CHECK ("cuentas_por_cobrar"."certificaciones_fel"."verificacion" <> 'sin_verificar' or "cuentas_por_cobrar"."certificaciones_fel"."medio" = 'transcripcion' or "cuentas_por_cobrar"."certificaciones_fel"."subtipo_de_importacion" = 'excel'
      or "cuentas_por_cobrar"."certificaciones_fel"."captura" = 'manual');--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."certificaciones_fel" ADD CONSTRAINT "certificaciones_fel_estado_sat_valido" CHECK ("cuentas_por_cobrar"."certificaciones_fel"."estado_sat" in ('vigente', 'anulado', 'rechazado'));--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."ventas" ADD CONSTRAINT "ventas_clase_de_receptor_valida" CHECK ("cuentas_por_cobrar"."ventas"."clase_de_receptor" is null or "cuentas_por_cobrar"."ventas"."clase_de_receptor" in ('nit', 'cui', 'cf'));--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."ventas" ADD CONSTRAINT "ventas_nombre_del_receptor_largo" CHECK ("cuentas_por_cobrar"."ventas"."nombre_del_receptor" is null or length("cuentas_por_cobrar"."ventas"."nombre_del_receptor") between 1 and 200);