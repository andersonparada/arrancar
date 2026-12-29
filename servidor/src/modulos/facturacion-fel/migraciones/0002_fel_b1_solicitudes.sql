CREATE TABLE "facturacion_fel"."contenidos_de_solicitud" (
	"solicitud_id" uuid PRIMARY KEY NOT NULL,
	"empresa_id" uuid NOT NULL,
	"documento" jsonb NOT NULL,
	"xml_enviado" text NOT NULL,
	"frases" jsonb NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "contenidos_de_solicitud_documento" CHECK (octet_length("facturacion_fel"."contenidos_de_solicitud"."documento"::text) <= 524288),
	CONSTRAINT "contenidos_de_solicitud_xml" CHECK (octet_length("facturacion_fel"."contenidos_de_solicitud"."xml_enviado") <= 1048576)
);
--> statement-breakpoint
ALTER TABLE "facturacion_fel"."contenidos_de_solicitud" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "facturacion_fel"."intentos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"solicitud_id" uuid NOT NULL,
	"numero" integer NOT NULL,
	"accion" text NOT NULL,
	"empezo_en" timestamp with time zone NOT NULL,
	"duracion_ms" integer NOT NULL,
	"resultado" text NOT NULL,
	"codigo" text,
	"mensaje" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "intentos_numero_unico" UNIQUE("solicitud_id","numero"),
	CONSTRAINT "intentos_accion" CHECK ("facturacion_fel"."intentos"."accion" in ('enviar', 'consultar', 'anular')),
	CONSTRAINT "intentos_mensaje" CHECK (char_length("facturacion_fel"."intentos"."mensaje") <= 1000)
);
--> statement-breakpoint
ALTER TABLE "facturacion_fel"."intentos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "facturacion_fel"."respuestas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"solicitud_id" uuid NOT NULL,
	"toma_id" uuid NOT NULL,
	"bytes" "bytea",
	"sha256" text NOT NULL,
	"recibida_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "respuestas_bytes" CHECK (octet_length("facturacion_fel"."respuestas"."bytes") <= 5242880)
);
--> statement-breakpoint
ALTER TABLE "facturacion_fel"."respuestas" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "facturacion_fel"."solicitudes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"cuenta_id" uuid NOT NULL,
	"conexion_id" uuid NOT NULL,
	"operacion" text NOT NULL,
	"clase" text DEFAULT 'documento' NOT NULL,
	"uso_requerido" text GENERATED ALWAYS AS (case when clase = 'prueba' then 'pruebas' else 'operacion' end) STORED NOT NULL,
	"recurso_dueno" text,
	"documento_dueno_id" uuid,
	"tipo_dte" text NOT NULL,
	"version_del_catalogo" text NOT NULL,
	"huella_del_documento" text NOT NULL,
	"emitido_en" timestamp with time zone NOT NULL,
	"solicitada_por" uuid NOT NULL,
	"estado" text DEFAULT 'pendiente' NOT NULL,
	"motivo_de_revision" text,
	"campos_con_diferencias" text[],
	"intentos" integer DEFAULT 0 NOT NULL,
	"proximo_intento_en" timestamp with time zone DEFAULT now() NOT NULL,
	"toma_id" uuid,
	"tomada_hasta" timestamp with time zone,
	"enviada_en" timestamp with time zone,
	"reenvio_autorizado_por" uuid,
	"entregada_al_dueno_en" timestamp with time zone,
	"error_de_entrega" text,
	"codigo_de_rechazo" text,
	"motivo_de_rechazo" text,
	"autorizacion" uuid,
	"serie" text,
	"numero" text,
	"certificado_en" timestamp with time zone,
	"anulado_en" timestamp with time zone,
	"nit_del_certificador" text,
	"nombre_del_certificador" text,
	"xml_archivo_id" uuid,
	"pdf_archivo_id" uuid,
	"captura" text DEFAULT 'automatica' NOT NULL,
	"aceptacion" text,
	"aceptacion_en" timestamp with time zone,
	"motivo_de_la_sat" text,
	"sustituida_en" timestamp with time zone,
	"solicitud_anulada_id" uuid,
	"reemplaza_a_id" uuid,
	"numero_de_acceso" integer,
	"en_contingencia_desde" timestamp with time zone,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "solicitudes_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "solicitudes_operacion" CHECK ("facturacion_fel"."solicitudes"."operacion" in ('emitir', 'anular')),
	CONSTRAINT "solicitudes_clase" CHECK ("facturacion_fel"."solicitudes"."clase" in ('documento', 'prueba')),
	CONSTRAINT "solicitudes_tipo_dte" CHECK ("facturacion_fel"."solicitudes"."tipo_dte" ~ '^[A-Z]{3,4}$'),
	CONSTRAINT "solicitudes_dueno" CHECK (("facturacion_fel"."solicitudes"."clase" = 'prueba') = ("facturacion_fel"."solicitudes"."recurso_dueno" is null)),
	CONSTRAINT "solicitudes_dueno_completo" CHECK (("facturacion_fel"."solicitudes"."recurso_dueno" is null) = ("facturacion_fel"."solicitudes"."documento_dueno_id" is null)),
	CONSTRAINT "solicitudes_anulacion" CHECK (("facturacion_fel"."solicitudes"."operacion" = 'anular') = ("facturacion_fel"."solicitudes"."solicitud_anulada_id" is not null)),
	CONSTRAINT "solicitudes_estado" CHECK ("facturacion_fel"."solicitudes"."estado" in ('pendiente', 'enviando', 'incierta', 'recibida', 'en_revision', 'certificada', 'rechazada', 'cancelada')),
	CONSTRAINT "solicitudes_motivo_de_revision" CHECK ("facturacion_fel"."solicitudes"."motivo_de_revision" in ('sin_respuesta', 'no_coincide', 'ilegible')),
	CONSTRAINT "solicitudes_revision_con_motivo" CHECK (("facturacion_fel"."solicitudes"."estado" = 'en_revision') = ("facturacion_fel"."solicitudes"."motivo_de_revision" is not null)),
	CONSTRAINT "solicitudes_toma_completa" CHECK (("facturacion_fel"."solicitudes"."toma_id" is null) = ("facturacion_fel"."solicitudes"."tomada_hasta" is null)),
	CONSTRAINT "solicitudes_rechazo_corto" CHECK (char_length("facturacion_fel"."solicitudes"."codigo_de_rechazo") <= 1000 and char_length("facturacion_fel"."solicitudes"."motivo_de_rechazo") <= 1000),
	CONSTRAINT "solicitudes_certificada_completa" CHECK ("facturacion_fel"."solicitudes"."estado" <> 'certificada' or "facturacion_fel"."solicitudes"."operacion" <> 'emitir' or ("facturacion_fel"."solicitudes"."autorizacion" is not null and "facturacion_fel"."solicitudes"."serie" is not null and "facturacion_fel"."solicitudes"."numero" is not null and "facturacion_fel"."solicitudes"."certificado_en" is not null and "facturacion_fel"."solicitudes"."nombre_del_certificador" is not null and "facturacion_fel"."solicitudes"."xml_archivo_id" is not null)),
	CONSTRAINT "solicitudes_autorizada_no_se_reenvia" CHECK ("facturacion_fel"."solicitudes"."operacion" <> 'emitir' or "facturacion_fel"."solicitudes"."autorizacion" is null or "facturacion_fel"."solicitudes"."estado" in ('recibida', 'en_revision', 'certificada')),
	CONSTRAINT "solicitudes_captura" CHECK ("facturacion_fel"."solicitudes"."captura" in ('automatica', 'manual')),
	CONSTRAINT "solicitudes_aceptacion" CHECK ("facturacion_fel"."solicitudes"."aceptacion" in ('sin_confirmar', 'aceptada', 'rechazada')),
	CONSTRAINT "solicitudes_sustituida" CHECK ("facturacion_fel"."solicitudes"."sustituida_en" is null or "facturacion_fel"."solicitudes"."aceptacion" is not distinct from 'rechazada'),
	CONSTRAINT "solicitudes_numero_de_acceso" CHECK ("facturacion_fel"."solicitudes"."numero_de_acceso" between 100000000 and 999999999)
);
--> statement-breakpoint
ALTER TABLE "facturacion_fel"."solicitudes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "facturacion_fel"."contenidos_de_solicitud" ADD CONSTRAINT "contenidos_de_solicitud_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "facturacion_fel"."contenidos_de_solicitud" ADD CONSTRAINT "contenidos_de_solicitud_solicitud_fk" FOREIGN KEY ("solicitud_id","empresa_id") REFERENCES "facturacion_fel"."solicitudes"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "facturacion_fel"."intentos" ADD CONSTRAINT "intentos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "facturacion_fel"."intentos" ADD CONSTRAINT "intentos_solicitud_fk" FOREIGN KEY ("solicitud_id","empresa_id") REFERENCES "facturacion_fel"."solicitudes"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "facturacion_fel"."respuestas" ADD CONSTRAINT "respuestas_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "facturacion_fel"."respuestas" ADD CONSTRAINT "respuestas_solicitud_fk" FOREIGN KEY ("solicitud_id","empresa_id") REFERENCES "facturacion_fel"."solicitudes"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "facturacion_fel"."solicitudes" ADD CONSTRAINT "solicitudes_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "facturacion_fel"."solicitudes" ADD CONSTRAINT "solicitudes_cuenta_id_cuentas_id_fk" FOREIGN KEY ("cuenta_id") REFERENCES "core"."cuentas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "facturacion_fel"."solicitudes" ADD CONSTRAINT "solicitudes_solicitada_por_usuarios_id_fk" FOREIGN KEY ("solicitada_por") REFERENCES "core"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "facturacion_fel"."solicitudes" ADD CONSTRAINT "solicitudes_conexion_fk" FOREIGN KEY ("conexion_id","empresa_id","uso_requerido") REFERENCES "facturacion_fel"."conexiones"("id","empresa_id","uso") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "facturacion_fel"."solicitudes" ADD CONSTRAINT "solicitudes_xml_fk" FOREIGN KEY ("xml_archivo_id","empresa_id") REFERENCES "core"."archivos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "facturacion_fel"."solicitudes" ADD CONSTRAINT "solicitudes_pdf_fk" FOREIGN KEY ("pdf_archivo_id","empresa_id") REFERENCES "core"."archivos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "facturacion_fel"."solicitudes" ADD CONSTRAINT "solicitudes_anulada_fk" FOREIGN KEY ("solicitud_anulada_id","empresa_id") REFERENCES "facturacion_fel"."solicitudes"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "facturacion_fel"."solicitudes" ADD CONSTRAINT "solicitudes_reemplaza_fk" FOREIGN KEY ("reemplaza_a_id","empresa_id") REFERENCES "facturacion_fel"."solicitudes"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "respuestas_solicitud_idx" ON "facturacion_fel"."respuestas" USING btree ("solicitud_id","recibida_en");--> statement-breakpoint
CREATE UNIQUE INDEX "solicitudes_viva_unica" ON "facturacion_fel"."solicitudes" USING btree ("empresa_id","recurso_dueno","documento_dueno_id","operacion") WHERE "facturacion_fel"."solicitudes"."clase" = 'documento' and "facturacion_fel"."solicitudes"."estado" not in ('rechazada', 'cancelada') and "facturacion_fel"."solicitudes"."sustituida_en" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "solicitudes_autorizacion_unica" ON "facturacion_fel"."solicitudes" USING btree ("empresa_id","autorizacion") WHERE "facturacion_fel"."solicitudes"."operacion" = 'emitir' and "facturacion_fel"."solicitudes"."autorizacion" is not null;--> statement-breakpoint
CREATE INDEX "solicitudes_por_trabajar_idx" ON "facturacion_fel"."solicitudes" USING btree ("proximo_intento_en") WHERE "facturacion_fel"."solicitudes"."estado" in ('pendiente', 'enviando', 'incierta', 'recibida') or ("facturacion_fel"."solicitudes"."estado" in ('certificada', 'rechazada') and "facturacion_fel"."solicitudes"."clase" = 'documento' and "facturacion_fel"."solicitudes"."entregada_al_dueno_en" is null);--> statement-breakpoint
CREATE INDEX "solicitudes_estado_idx" ON "facturacion_fel"."solicitudes" USING btree ("empresa_id","estado","creado_en");--> statement-breakpoint
CREATE INDEX "solicitudes_conexion_idx" ON "facturacion_fel"."solicitudes" USING btree ("conexion_id");--> statement-breakpoint
CREATE INDEX "solicitudes_xml_idx" ON "facturacion_fel"."solicitudes" USING btree ("xml_archivo_id");--> statement-breakpoint
CREATE POLICY "agregar_en_la_empresa" ON "facturacion_fel"."contenidos_de_solicitud" AS PERMISSIVE FOR INSERT TO "arrancar_app" WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "nadie_lee" ON "facturacion_fel"."contenidos_de_solicitud" AS PERMISSIVE FOR SELECT TO "arrancar_app" USING (false);--> statement-breakpoint
CREATE POLICY "agregar_en_la_empresa" ON "facturacion_fel"."intentos" AS PERMISSIVE FOR INSERT TO "arrancar_app" WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "leer_en_la_empresa" ON "facturacion_fel"."intentos" AS PERMISSIVE FOR SELECT TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "agregar_en_la_empresa" ON "facturacion_fel"."respuestas" AS PERMISSIVE FOR INSERT TO "arrancar_app" WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "nadie_lee" ON "facturacion_fel"."respuestas" AS PERMISSIVE FOR SELECT TO "arrancar_app" USING (false);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "facturacion_fel"."solicitudes" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);