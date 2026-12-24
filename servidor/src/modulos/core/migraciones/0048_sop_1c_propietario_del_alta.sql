-- SOP-1c (docs/modulos/diseno-rls-de-core.md): la cuenta guarda a quién se le abrió. Se fija al crearla y la
-- aplicación no la puede cambiar (`privilegios-restringidos.ts`). Las que ya existían tienen el alta terminada.
ALTER TABLE "core"."cuentas" ADD COLUMN "propietario_del_alta_id" uuid;--> statement-breakpoint
ALTER TABLE "core"."cuentas" ADD COLUMN "propietario_ya_existia" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "core"."cuentas" ADD CONSTRAINT "cuentas_propietario_del_alta_id_usuarios_id_fk" FOREIGN KEY ("propietario_del_alta_id") REFERENCES "core"."usuarios"("id") ON DELETE restrict ON UPDATE no action;