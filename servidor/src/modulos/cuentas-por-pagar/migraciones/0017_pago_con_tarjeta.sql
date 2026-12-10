ALTER TABLE "cuentas_por_pagar"."pagos" DROP CONSTRAINT "pagos_forma_valida";--> statement-breakpoint
DROP INDEX "cuentas_por_pagar"."pagos_movimiento_creado_unico";--> statement-breakpoint
CREATE UNIQUE INDEX "pagos_movimiento_creado_unico" ON "cuentas_por_pagar"."pagos" USING btree ("movimiento_id") WHERE "cuentas_por_pagar"."pagos"."forma" in ('cheque', 'nota_de_debito', 'tarjeta');--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."pagos" ADD CONSTRAINT "pagos_forma_valida" CHECK ("cuentas_por_pagar"."pagos"."forma" in ('cheque', 'nota_de_debito', 'nota_ligada', 'cuenta_de_apertura', 'efectivo', 'cheque_de_apertura', 'tarjeta'));
--> statement-breakpoint
-- TC-5: pagar con tarjeta de crédito; lo reciben, por rol y por usuario, quienes ya podían emitir pagos.
INSERT INTO "core"."rol_permisos" ("rol_id", "permiso")
SELECT "rol_id", 'cuentas-por-pagar.pagos.pagar-con-tarjeta' FROM "core"."rol_permisos" WHERE "permiso" = 'cuentas-por-pagar.pagos.emitir'
ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO "core"."usuario_permisos" ("cuenta_id", "usuario_id", "permiso")
SELECT "cuenta_id", "usuario_id", 'cuentas-por-pagar.pagos.pagar-con-tarjeta' FROM "core"."usuario_permisos" WHERE "permiso" = 'cuentas-por-pagar.pagos.emitir'
ON CONFLICT DO NOTHING;
