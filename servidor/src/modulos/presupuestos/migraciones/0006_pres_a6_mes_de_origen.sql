ALTER TABLE "presupuestos"."seguimientos_de_lo_previsto" ADD COLUMN "mes_origen" date;--> statement-breakpoint
-- Las marcas que ya hubiera se hicieron sobre el mes de su renglón.
UPDATE "presupuestos"."seguimientos_de_lo_previsto" AS s SET "mes_origen" = r."mes" FROM "presupuestos"."renglones" AS r WHERE r."id" = s."renglon_id";--> statement-breakpoint
ALTER TABLE "presupuestos"."seguimientos_de_lo_previsto" ALTER COLUMN "mes_origen" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "presupuestos"."seguimientos_de_lo_previsto" ADD CONSTRAINT "seguimientos_mes_origen" CHECK (extract(day from "presupuestos"."seguimientos_de_lo_previsto"."mes_origen") = 1);