CREATE TABLE "planilla"."autorizaciones_de_embargos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"descuento_id" uuid NOT NULL,
	"localidad_id" uuid NOT NULL,
	"grupo_de_pago_id" uuid NOT NULL,
	"tipo" text NOT NULL,
	"resolucion_id" uuid,
	"linea_de_recibo_id" uuid,
	"monto" numeric(14, 2),
	"en_disputa_medido" numeric(14, 2),
	"cambio" jsonb,
	"deja_sin_efecto_a_id" uuid,
	"motivo" text NOT NULL,
	"estado" text DEFAULT 'solicitada' NOT NULL,
	"resuelta_por" uuid,
	"resuelta_en" timestamp with time zone,
	"motivo_de_resolucion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid NOT NULL,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "autorizaciones_de_embargos_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "autorizaciones_tipo_valido" CHECK ("planilla"."autorizaciones_de_embargos"."tipo" in ('liberar', 'devolver', 'cambiar_entrega', 'corregir_recepcion', 'corregir_alimentos_atrasados', 'corregir_alcance', 'corregir_lo_que_pide', 'alta_anterior', 'terminar', 'anular', 'quitar_autorizacion')),
	CONSTRAINT "autorizaciones_con_resolucion" CHECK ("planilla"."autorizaciones_de_embargos"."tipo" not in ('liberar', 'devolver', 'terminar') or "planilla"."autorizaciones_de_embargos"."resolucion_id" is not null),
	CONSTRAINT "autorizaciones_linea_solo_al_liberar" CHECK (("planilla"."autorizaciones_de_embargos"."tipo" = 'liberar') = ("planilla"."autorizaciones_de_embargos"."linea_de_recibo_id" is not null)),
	CONSTRAINT "autorizaciones_monto_segun_el_tipo" CHECK (("planilla"."autorizaciones_de_embargos"."tipo" in ('liberar', 'devolver')) = ("planilla"."autorizaciones_de_embargos"."monto" is not null) and ("planilla"."autorizaciones_de_embargos"."monto" is null or "planilla"."autorizaciones_de_embargos"."monto" > 0)),
	CONSTRAINT "autorizaciones_disputa_al_liberar" CHECK (("planilla"."autorizaciones_de_embargos"."tipo" = 'liberar') = ("planilla"."autorizaciones_de_embargos"."en_disputa_medido" is not null)),
	CONSTRAINT "autorizaciones_cambio_segun_el_tipo" CHECK (case when "planilla"."autorizaciones_de_embargos"."tipo" in ('cambiar_entrega', 'corregir_recepcion', 'corregir_alimentos_atrasados',
          'corregir_alcance', 'corregir_lo_que_pide', 'terminar') then "planilla"."autorizaciones_de_embargos"."cambio" is not null
        when "planilla"."autorizaciones_de_embargos"."tipo" = 'anular' then true else "planilla"."autorizaciones_de_embargos"."cambio" is null end),
	CONSTRAINT "autorizaciones_quita_una" CHECK (("planilla"."autorizaciones_de_embargos"."tipo" = 'quitar_autorizacion') = ("planilla"."autorizaciones_de_embargos"."deja_sin_efecto_a_id" is not null)),
	CONSTRAINT "autorizaciones_motivo_largo" CHECK (char_length(trim("planilla"."autorizaciones_de_embargos"."motivo")) between 10 and 300),
	CONSTRAINT "autorizaciones_estado_valido" CHECK ("planilla"."autorizaciones_de_embargos"."estado" in ('solicitada', 'autorizada', 'rechazada', 'retirada', 'sin_efecto')),
	CONSTRAINT "autorizaciones_segunda_persona" CHECK ("planilla"."autorizaciones_de_embargos"."estado" not in ('autorizada', 'rechazada', 'sin_efecto')
        or ("planilla"."autorizaciones_de_embargos"."resuelta_por" is not null and "planilla"."autorizaciones_de_embargos"."resuelta_en" is not null and "planilla"."autorizaciones_de_embargos"."resuelta_por" is distinct from "planilla"."autorizaciones_de_embargos"."creado_por"))
);
--> statement-breakpoint
ALTER TABLE "planilla"."autorizaciones_de_embargos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "planilla"."informes_al_juzgado" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"descuento_id" uuid NOT NULL,
	"localidad_id" uuid NOT NULL,
	"grupo_de_pago_id" uuid NOT NULL,
	"planilla_id" uuid,
	"asunto" text NOT NULL,
	"fecha" date NOT NULL,
	"medio" text NOT NULL,
	"acuse" text,
	"notas" text,
	"estado" text DEFAULT 'vigente' NOT NULL,
	"fecha_de_anulacion" date,
	"motivo_de_anulacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid NOT NULL,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "informes_asunto_valido" CHECK ("planilla"."informes_al_juzgado"."asunto" in ('no_alcanza', 'disputa', 'pide_aclaracion', 'otro')),
	CONSTRAINT "informes_medio_valido" CHECK ("planilla"."informes_al_juzgado"."medio" in ('en_persona', 'correo', 'mensajeria', 'otro')),
	CONSTRAINT "informes_estado_valido" CHECK ("planilla"."informes_al_juzgado"."estado" in ('vigente', 'anulado')),
	CONSTRAINT "informes_anulacion_completa" CHECK (("planilla"."informes_al_juzgado"."estado" = 'anulado') = ("planilla"."informes_al_juzgado"."fecha_de_anulacion" is not null) and ("planilla"."informes_al_juzgado"."fecha_de_anulacion" is null) = ("planilla"."informes_al_juzgado"."motivo_de_anulacion" is null)),
	CONSTRAINT "informes_motivo_largo" CHECK (char_length(trim("planilla"."informes_al_juzgado"."motivo_de_anulacion")) between 10 and 300)
);
--> statement-breakpoint
ALTER TABLE "planilla"."informes_al_juzgado" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "planilla"."ordenes_de_embargo" (
	"empresa_id" uuid NOT NULL,
	"descuento_id" uuid PRIMARY KEY NOT NULL,
	"localidad_id" uuid NOT NULL,
	"grupo_de_pago_id" uuid NOT NULL,
	"referencia" text NOT NULL,
	"oficio_numero" text,
	"oficio_sin_numero" boolean DEFAULT false NOT NULL,
	"oficio_fecha" date,
	"recibida_por" text,
	"recibida_a_las" time(0),
	"origen_de_la_hora" text,
	"entrega_ordenada" text,
	"receptor_ordenado" text,
	"cuenta_de_entrega" text,
	"receptor_fijado_por" uuid,
	"que_trae_el_oficio" text,
	"inicio_segun_el_oficio" text,
	"rige_desde" date,
	"trae_atrasos" text,
	"monto_de_atrasos" numeric(14, 2),
	"alcanza_lo_retenido" text,
	"por_completar" boolean DEFAULT false NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "ordenes_de_embargo_referencia_unica" UNIQUE("empresa_id","referencia"),
	CONSTRAINT "ordenes_de_embargo_numero_largo" CHECK (char_length(trim("planilla"."ordenes_de_embargo"."oficio_numero")) between 1 and 60),
	CONSTRAINT "ordenes_de_embargo_sin_numero" CHECK (not "planilla"."ordenes_de_embargo"."oficio_sin_numero" or "planilla"."ordenes_de_embargo"."oficio_numero" is null),
	CONSTRAINT "ordenes_de_embargo_recibida_por_largo" CHECK (char_length(trim("planilla"."ordenes_de_embargo"."recibida_por")) between 3 and 150),
	CONSTRAINT "ordenes_de_embargo_origen_valido" CHECK ("planilla"."ordenes_de_embargo"."origen_de_la_hora" in ('cedula', 'sello', 'correo', 'declaracion')),
	CONSTRAINT "ordenes_de_embargo_hora_con_origen" CHECK (("planilla"."ordenes_de_embargo"."recibida_a_las" is null) = ("planilla"."ordenes_de_embargo"."origen_de_la_hora" is null)),
	CONSTRAINT "ordenes_de_embargo_entrega_valida" CHECK ("planilla"."ordenes_de_embargo"."entrega_ordenada" in ('al_beneficiario', 'a_una_cuenta', 'al_juzgado')),
	CONSTRAINT "ordenes_de_embargo_receptor_largo" CHECK (char_length(trim("planilla"."ordenes_de_embargo"."receptor_ordenado")) between 3 and 150),
	CONSTRAINT "ordenes_de_embargo_cuenta_larga" CHECK (char_length(trim("planilla"."ordenes_de_embargo"."cuenta_de_entrega")) between 3 and 60),
	CONSTRAINT "ordenes_de_embargo_cuenta_segun_la_entrega" CHECK (("planilla"."ordenes_de_embargo"."cuenta_de_entrega" is not null) = coalesce("planilla"."ordenes_de_embargo"."entrega_ordenada" = 'a_una_cuenta', false)),
	CONSTRAINT "ordenes_de_embargo_contenido_valido" CHECK ("planilla"."ordenes_de_embargo"."que_trae_el_oficio" in ('solo_el_aumento', 'otra_parte')),
	CONSTRAINT "ordenes_de_embargo_inicio_valido" CHECK ("planilla"."ordenes_de_embargo"."inicio_segun_el_oficio" in ('fecha', 'no_lo_dice', 'no_esta_claro')),
	CONSTRAINT "ordenes_de_embargo_rige_desde" CHECK (("planilla"."ordenes_de_embargo"."rige_desde" is not null) = coalesce("planilla"."ordenes_de_embargo"."inicio_segun_el_oficio" = 'fecha', false)),
	CONSTRAINT "ordenes_de_embargo_atrasos_validos" CHECK ("planilla"."ordenes_de_embargo"."trae_atrasos" in ('si', 'no_los_ordena', 'no_esta_claro')),
	CONSTRAINT "ordenes_de_embargo_monto_de_atrasos" CHECK ("planilla"."ordenes_de_embargo"."monto_de_atrasos" is null or ("planilla"."ordenes_de_embargo"."monto_de_atrasos" > 0 and coalesce("planilla"."ordenes_de_embargo"."trae_atrasos" = 'si', false))),
	CONSTRAINT "ordenes_de_embargo_alcance_valido" CHECK ("planilla"."ordenes_de_embargo"."alcanza_lo_retenido" in ('si', 'no', 'no_lo_dice')),
	CONSTRAINT "ordenes_de_embargo_completa" CHECK ("planilla"."ordenes_de_embargo"."por_completar" or (("planilla"."ordenes_de_embargo"."oficio_numero" is not null or "planilla"."ordenes_de_embargo"."oficio_sin_numero") and "planilla"."ordenes_de_embargo"."oficio_fecha" is not null
      and "planilla"."ordenes_de_embargo"."recibida_por" is not null and "planilla"."ordenes_de_embargo"."entrega_ordenada" is not null and "planilla"."ordenes_de_embargo"."receptor_ordenado" is not null))
);
--> statement-breakpoint
ALTER TABLE "planilla"."ordenes_de_embargo" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "planilla"."ordenes_de_la_resolucion" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"descuento_id" uuid NOT NULL,
	"localidad_id" uuid NOT NULL,
	"grupo_de_pago_id" uuid NOT NULL,
	"resolucion_id" uuid NOT NULL,
	"favorecida" boolean NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid NOT NULL,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid
);
--> statement-breakpoint
ALTER TABLE "planilla"."ordenes_de_la_resolucion" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "planilla"."resoluciones_de_embargos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"descuento_id" uuid NOT NULL,
	"localidad_id" uuid NOT NULL,
	"grupo_de_pago_id" uuid NOT NULL,
	"tipo" text NOT NULL,
	"numero" text,
	"sin_numero" boolean DEFAULT false NOT NULL,
	"fecha" date NOT NULL,
	"recibida_el" date NOT NULL,
	"recibida_por" text NOT NULL,
	"deja_de_retener_desde" date,
	"destino_de_lo_retenido" text,
	"firmeza" text,
	"monto_alcanzado" numeric(14, 2),
	"notas" text,
	"anulada_en" timestamp with time zone,
	"motivo_de_anulacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid NOT NULL,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "resoluciones_de_embargos_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "resoluciones_tipo_valido" CHECK ("planilla"."resoluciones_de_embargos"."tipo" in ('reparto', 'levantamiento', 'entrega', 'reduccion_o_aclaracion', 'sobre_lo_retenido', 'no_pagar')),
	CONSTRAINT "resoluciones_numero_o_sin_numero" CHECK (("planilla"."resoluciones_de_embargos"."numero" is null) = "planilla"."resoluciones_de_embargos"."sin_numero"),
	CONSTRAINT "resoluciones_numero_largo" CHECK (char_length(trim("planilla"."resoluciones_de_embargos"."numero")) between 1 and 60),
	CONSTRAINT "resoluciones_fechas" CHECK ("planilla"."resoluciones_de_embargos"."fecha" <= "planilla"."resoluciones_de_embargos"."recibida_el"),
	CONSTRAINT "resoluciones_recibida_por_largo" CHECK (char_length(trim("planilla"."resoluciones_de_embargos"."recibida_por")) between 3 and 150),
	CONSTRAINT "resoluciones_notas_largas" CHECK (char_length("planilla"."resoluciones_de_embargos"."notas") <= 300),
	CONSTRAINT "resoluciones_levantamiento_con_fecha" CHECK (("planilla"."resoluciones_de_embargos"."tipo" = 'levantamiento') = ("planilla"."resoluciones_de_embargos"."deja_de_retener_desde" is not null)),
	CONSTRAINT "resoluciones_destino_segun_el_tipo" CHECK (("planilla"."resoluciones_de_embargos"."tipo" in ('levantamiento', 'sobre_lo_retenido')) = ("planilla"."resoluciones_de_embargos"."destino_de_lo_retenido" is not null)),
	CONSTRAINT "resoluciones_destino_valido" CHECK ("planilla"."resoluciones_de_embargos"."destino_de_lo_retenido" in ('devolver_al_trabajador', 'entregar_al_acreedor', 'entregar_al_juzgado', 'no_lo_dice')),
	CONSTRAINT "resoluciones_lo_retenido_no_se_repite" CHECK ("planilla"."resoluciones_de_embargos"."tipo" <> 'sobre_lo_retenido' or "planilla"."resoluciones_de_embargos"."destino_de_lo_retenido" <> 'no_lo_dice'),
	CONSTRAINT "resoluciones_firmeza_valida" CHECK ("planilla"."resoluciones_de_embargos"."firmeza" in ('consta', 'no_consta', 'ordena_cumplir_ya')),
	CONSTRAINT "resoluciones_levantamiento_con_firmeza" CHECK (("planilla"."resoluciones_de_embargos"."tipo" = 'levantamiento') = ("planilla"."resoluciones_de_embargos"."firmeza" is not null)),
	CONSTRAINT "resoluciones_monto_alcanzado" CHECK ("planilla"."resoluciones_de_embargos"."monto_alcanzado" is null or ("planilla"."resoluciones_de_embargos"."monto_alcanzado" > 0 and "planilla"."resoluciones_de_embargos"."tipo" = 'no_pagar')),
	CONSTRAINT "resoluciones_anulacion_completa" CHECK (("planilla"."resoluciones_de_embargos"."anulada_en" is null) = ("planilla"."resoluciones_de_embargos"."motivo_de_anulacion" is null)),
	CONSTRAINT "resoluciones_motivo_largo" CHECK (char_length(trim("planilla"."resoluciones_de_embargos"."motivo_de_anulacion")) between 10 and 300)
);
--> statement-breakpoint
ALTER TABLE "planilla"."resoluciones_de_embargos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "planilla"."abonos_y_reintegros" ADD COLUMN "autorizacion_id" uuid;--> statement-breakpoint
ALTER TABLE "planilla"."autorizaciones_de_embargos" ADD CONSTRAINT "autorizaciones_de_embargos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."autorizaciones_de_embargos" ADD CONSTRAINT "autorizaciones_descuento_fk" FOREIGN KEY ("descuento_id","localidad_id","grupo_de_pago_id","empresa_id") REFERENCES "planilla"."descuentos_programados"("id","localidad_id","grupo_de_pago_id","empresa_id") ON DELETE no action ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "planilla"."autorizaciones_de_embargos" ADD CONSTRAINT "autorizaciones_resolucion_fk" FOREIGN KEY ("resolucion_id","empresa_id") REFERENCES "planilla"."resoluciones_de_embargos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."autorizaciones_de_embargos" ADD CONSTRAINT "autorizaciones_deja_sin_efecto_fk" FOREIGN KEY ("deja_sin_efecto_a_id","empresa_id") REFERENCES "planilla"."autorizaciones_de_embargos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."informes_al_juzgado" ADD CONSTRAINT "informes_al_juzgado_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."informes_al_juzgado" ADD CONSTRAINT "informes_descuento_fk" FOREIGN KEY ("descuento_id","localidad_id","grupo_de_pago_id","empresa_id") REFERENCES "planilla"."descuentos_programados"("id","localidad_id","grupo_de_pago_id","empresa_id") ON DELETE no action ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "planilla"."informes_al_juzgado" ADD CONSTRAINT "informes_planilla_fk" FOREIGN KEY ("planilla_id","empresa_id") REFERENCES "planilla"."planillas"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."ordenes_de_embargo" ADD CONSTRAINT "ordenes_de_embargo_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."ordenes_de_embargo" ADD CONSTRAINT "ordenes_de_embargo_descuento_fk" FOREIGN KEY ("descuento_id","localidad_id","grupo_de_pago_id","empresa_id") REFERENCES "planilla"."descuentos_programados"("id","localidad_id","grupo_de_pago_id","empresa_id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "planilla"."ordenes_de_la_resolucion" ADD CONSTRAINT "ordenes_de_la_resolucion_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."ordenes_de_la_resolucion" ADD CONSTRAINT "ordenes_de_la_resolucion_resolucion_fk" FOREIGN KEY ("resolucion_id","empresa_id") REFERENCES "planilla"."resoluciones_de_embargos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."ordenes_de_la_resolucion" ADD CONSTRAINT "ordenes_de_la_resolucion_descuento_fk" FOREIGN KEY ("descuento_id","localidad_id","grupo_de_pago_id","empresa_id") REFERENCES "planilla"."descuentos_programados"("id","localidad_id","grupo_de_pago_id","empresa_id") ON DELETE no action ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "planilla"."resoluciones_de_embargos" ADD CONSTRAINT "resoluciones_de_embargos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planilla"."resoluciones_de_embargos" ADD CONSTRAINT "resoluciones_descuento_fk" FOREIGN KEY ("descuento_id","localidad_id","grupo_de_pago_id","empresa_id") REFERENCES "planilla"."descuentos_programados"("id","localidad_id","grupo_de_pago_id","empresa_id") ON DELETE no action ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "autorizaciones_bandeja_idx" ON "planilla"."autorizaciones_de_embargos" USING btree ("empresa_id","estado","creado_en");--> statement-breakpoint
CREATE INDEX "autorizaciones_descuento_idx" ON "planilla"."autorizaciones_de_embargos" USING btree ("descuento_id");--> statement-breakpoint
CREATE INDEX "autorizaciones_linea_idx" ON "planilla"."autorizaciones_de_embargos" USING btree ("linea_de_recibo_id") WHERE "planilla"."autorizaciones_de_embargos"."linea_de_recibo_id" is not null;--> statement-breakpoint
CREATE INDEX "autorizaciones_resolucion_idx" ON "planilla"."autorizaciones_de_embargos" USING btree ("resolucion_id") WHERE "planilla"."autorizaciones_de_embargos"."resolucion_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "autorizaciones_pendiente_unica" ON "planilla"."autorizaciones_de_embargos" USING btree ("descuento_id","tipo") WHERE "planilla"."autorizaciones_de_embargos"."estado" = 'solicitada' and "planilla"."autorizaciones_de_embargos"."tipo" <> 'liberar';--> statement-breakpoint
CREATE UNIQUE INDEX "autorizaciones_liberacion_pendiente_unica" ON "planilla"."autorizaciones_de_embargos" USING btree ("linea_de_recibo_id") WHERE "planilla"."autorizaciones_de_embargos"."estado" = 'solicitada' and "planilla"."autorizaciones_de_embargos"."tipo" = 'liberar';--> statement-breakpoint
CREATE INDEX "informes_descuento_idx" ON "planilla"."informes_al_juzgado" USING btree ("descuento_id","fecha");--> statement-breakpoint
CREATE INDEX "informes_planilla_idx" ON "planilla"."informes_al_juzgado" USING btree ("planilla_id") WHERE "planilla"."informes_al_juzgado"."planilla_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "ordenes_de_la_resolucion_unica" ON "planilla"."ordenes_de_la_resolucion" USING btree ("resolucion_id","descuento_id");--> statement-breakpoint
CREATE INDEX "ordenes_de_la_resolucion_descuento_idx" ON "planilla"."ordenes_de_la_resolucion" USING btree ("descuento_id");--> statement-breakpoint
CREATE INDEX "resoluciones_descuento_idx" ON "planilla"."resoluciones_de_embargos" USING btree ("descuento_id");--> statement-breakpoint
ALTER TABLE "planilla"."abonos_y_reintegros" ADD CONSTRAINT "abonos_autorizacion_fk" FOREIGN KEY ("autorizacion_id","empresa_id") REFERENCES "planilla"."autorizaciones_de_embargos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "abonos_autorizacion_idx" ON "planilla"."abonos_y_reintegros" USING btree ("autorizacion_id") WHERE "planilla"."abonos_y_reintegros"."autorizacion_id" is not null;--> statement-breakpoint
ALTER TABLE "planilla"."lineas_de_recibo" ADD CONSTRAINT "lineas_de_recibo_alcance_unico" UNIQUE("id","localidad_id","grupo_de_pago_id","empresa_id");--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "planilla"."autorizaciones_de_embargos" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "planilla"."autorizaciones_de_embargos" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or localidad_id in (
      select a.localidad_id from empresas.accesos_a_localidades a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) WITH CHECK ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or localidad_id in (
      select a.localidad_id from empresas.accesos_a_localidades a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    ));--> statement-breakpoint
CREATE POLICY "alcance_planilla_grupos_de_pago" ON "planilla"."autorizaciones_de_embargos" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('planilla.grupos-de-pago' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or grupo_de_pago_id in (
      select a.grupo_de_pago_id from planilla.accesos_a_grupos_de_pago a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) WITH CHECK ('planilla.grupos-de-pago' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or grupo_de_pago_id in (
      select a.grupo_de_pago_id from planilla.accesos_a_grupos_de_pago a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    ));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "planilla"."informes_al_juzgado" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "planilla"."informes_al_juzgado" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or localidad_id in (
      select a.localidad_id from empresas.accesos_a_localidades a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) WITH CHECK ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or localidad_id in (
      select a.localidad_id from empresas.accesos_a_localidades a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    ));--> statement-breakpoint
CREATE POLICY "alcance_planilla_grupos_de_pago" ON "planilla"."informes_al_juzgado" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('planilla.grupos-de-pago' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or grupo_de_pago_id in (
      select a.grupo_de_pago_id from planilla.accesos_a_grupos_de_pago a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) WITH CHECK ('planilla.grupos-de-pago' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or grupo_de_pago_id in (
      select a.grupo_de_pago_id from planilla.accesos_a_grupos_de_pago a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    ));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "planilla"."ordenes_de_embargo" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "planilla"."ordenes_de_embargo" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or localidad_id in (
      select a.localidad_id from empresas.accesos_a_localidades a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) WITH CHECK ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or localidad_id in (
      select a.localidad_id from empresas.accesos_a_localidades a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    ));--> statement-breakpoint
CREATE POLICY "alcance_planilla_grupos_de_pago" ON "planilla"."ordenes_de_embargo" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('planilla.grupos-de-pago' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or grupo_de_pago_id in (
      select a.grupo_de_pago_id from planilla.accesos_a_grupos_de_pago a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) WITH CHECK ('planilla.grupos-de-pago' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or grupo_de_pago_id in (
      select a.grupo_de_pago_id from planilla.accesos_a_grupos_de_pago a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    ));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "planilla"."ordenes_de_la_resolucion" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "planilla"."ordenes_de_la_resolucion" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or localidad_id in (
      select a.localidad_id from empresas.accesos_a_localidades a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) WITH CHECK ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or localidad_id in (
      select a.localidad_id from empresas.accesos_a_localidades a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    ));--> statement-breakpoint
CREATE POLICY "alcance_planilla_grupos_de_pago" ON "planilla"."ordenes_de_la_resolucion" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('planilla.grupos-de-pago' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or grupo_de_pago_id in (
      select a.grupo_de_pago_id from planilla.accesos_a_grupos_de_pago a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) WITH CHECK ('planilla.grupos-de-pago' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or grupo_de_pago_id in (
      select a.grupo_de_pago_id from planilla.accesos_a_grupos_de_pago a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    ));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "planilla"."resoluciones_de_embargos" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "planilla"."resoluciones_de_embargos" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or localidad_id in (
      select a.localidad_id from empresas.accesos_a_localidades a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) WITH CHECK ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or localidad_id in (
      select a.localidad_id from empresas.accesos_a_localidades a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    ));--> statement-breakpoint
CREATE POLICY "alcance_planilla_grupos_de_pago" ON "planilla"."resoluciones_de_embargos" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('planilla.grupos-de-pago' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or grupo_de_pago_id in (
      select a.grupo_de_pago_id from planilla.accesos_a_grupos_de_pago a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) WITH CHECK ('planilla.grupos-de-pago' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or grupo_de_pago_id in (
      select a.grupo_de_pago_id from planilla.accesos_a_grupos_de_pago a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    ));