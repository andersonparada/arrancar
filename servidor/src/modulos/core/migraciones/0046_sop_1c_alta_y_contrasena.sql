ALTER TABLE "core"."bitacora_superacceso" DROP CONSTRAINT "bitacora_superacceso_usuario_id_usuarios_id_fk";
--> statement-breakpoint
ALTER TABLE "core"."cuentas" ADD COLUMN "alta_terminada_en" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "core"."usuarios" ADD COLUMN "debe_cambiar_contrasena" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "core"."bitacora_superacceso" ADD CONSTRAINT "bitacora_superacceso_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "core"."usuarios"("id") ON DELETE restrict ON UPDATE no action;