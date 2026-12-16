CREATE TABLE "cultivos"."cosechas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"anio" smallint NOT NULL,
	"numero" integer NOT NULL,
	"ciclo_id" uuid NOT NULL,
	"localidad_id" uuid NOT NULL,
	"fecha" date NOT NULL,
	"bodega_id" uuid NOT NULL,
	"documento_de_inventario_id" uuid NOT NULL,
	"costo_total" numeric(14, 2) NOT NULL,
	"valuacion" text DEFAULT 'costo' NOT NULL,
	"aviso_de_carencia" boolean DEFAULT false NOT NULL,
	"observaciones" text,
	"estado" text DEFAULT 'vigente' NOT NULL,
	"fecha_de_anulacion" date,
	"anulado_en" timestamp with time zone,
	"anulado_por" uuid,
	"motivo_de_anulacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "cosechas_numero_unico" UNIQUE("empresa_id","anio","numero"),
	CONSTRAINT "cosechas_documento_unico" UNIQUE("documento_de_inventario_id"),
	CONSTRAINT "cosechas_id_empresa_localidad_unico" UNIQUE("id","empresa_id","localidad_id"),
	CONSTRAINT "cosechas_id_empresa_localidad_bodega_unico" UNIQUE("id","empresa_id","localidad_id","bodega_id"),
	CONSTRAINT "cosechas_estado_valido" CHECK ("cultivos"."cosechas"."estado" in ('vigente', 'anulada')),
	CONSTRAINT "cosechas_numero_valido" CHECK ("cultivos"."cosechas"."numero" > 0),
	CONSTRAINT "cosechas_costo_valido" CHECK ("cultivos"."cosechas"."costo_total" >= 0),
	CONSTRAINT "cosechas_valuacion_valida" CHECK ("cultivos"."cosechas"."valuacion" in ('costo', 'valor_de_referencia')),
	CONSTRAINT "cosechas_observaciones_validas" CHECK (("cultivos"."cosechas"."observaciones" is null or (char_length("cultivos"."cosechas"."observaciones") between 1 and 300 and "cultivos"."cosechas"."observaciones" = btrim("cultivos"."cosechas"."observaciones")))),
	CONSTRAINT "cosechas_anulacion_completa" CHECK (("cultivos"."cosechas"."estado" = 'anulada') = ("cultivos"."cosechas"."anulado_en" is not null) and ("cultivos"."cosechas"."anulado_en" is not null) = ("cultivos"."cosechas"."anulado_por" is not null) and ("cultivos"."cosechas"."anulado_por" is not null) = ("cultivos"."cosechas"."motivo_de_anulacion" is not null)),
	CONSTRAINT "cosechas_motivo_de_anulacion_rango" CHECK ("cultivos"."cosechas"."motivo_de_anulacion" is null or char_length("cultivos"."cosechas"."motivo_de_anulacion") between 1 and 300),
	CONSTRAINT "cosechas_fecha_de_anulacion_de_su_estado" CHECK (("cultivos"."cosechas"."estado" = 'anulada') = ("cultivos"."cosechas"."fecha_de_anulacion" is not null)),
	CONSTRAINT "cosechas_fecha_de_anulacion_valida" CHECK ("cultivos"."cosechas"."fecha_de_anulacion" is null or "cultivos"."cosechas"."fecha_de_anulacion" >= "cultivos"."cosechas"."fecha")
);
--> statement-breakpoint
ALTER TABLE "cultivos"."cosechas" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cultivos"."perdidas_de_parcelas" (
	"perdida_id" uuid NOT NULL,
	"parcela_id" uuid NOT NULL,
	"empresa_id" uuid NOT NULL,
	"localidad_id" uuid NOT NULL,
	"ciclo_id" uuid NOT NULL,
	"superficie_m_2" numeric(14, 2) NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "perdidas_de_parcelas_pk" PRIMARY KEY("perdida_id","parcela_id"),
	CONSTRAINT "perdidas_de_parcelas_superficie_valida" CHECK ("cultivos"."perdidas_de_parcelas"."superficie_m_2" > 0)
);
--> statement-breakpoint
ALTER TABLE "cultivos"."perdidas_de_parcelas" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cultivos"."perdidas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"anio" smallint NOT NULL,
	"numero" integer NOT NULL,
	"ciclo_id" uuid NOT NULL,
	"localidad_id" uuid NOT NULL,
	"fecha" date NOT NULL,
	"causa" text NOT NULL,
	"detalle" text,
	"superficie_afectada_m_2" numeric(14, 2) NOT NULL,
	"porcentaje" numeric(5, 2),
	"monto" numeric(14, 2) NOT NULL,
	"soporte" text NOT NULL,
	"referencia_del_soporte" text,
	"estado" text DEFAULT 'vigente' NOT NULL,
	"fecha_de_anulacion" date,
	"anulado_en" timestamp with time zone,
	"anulado_por" uuid,
	"motivo_de_anulacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "perdidas_numero_unico" UNIQUE("empresa_id","anio","numero"),
	CONSTRAINT "perdidas_id_empresa_localidad_unico" UNIQUE("id","empresa_id","localidad_id"),
	CONSTRAINT "perdidas_estado_valido" CHECK ("cultivos"."perdidas"."estado" in ('vigente', 'anulada')),
	CONSTRAINT "perdidas_numero_valido" CHECK ("cultivos"."perdidas"."numero" > 0),
	CONSTRAINT "perdidas_causa_valida" CHECK ("cultivos"."perdidas"."causa" in ('sequia', 'exceso_de_lluvia', 'granizo', 'helada', 'plaga', 'enfermedad', 'incendio', 'robo', 'otra')),
	CONSTRAINT "perdidas_soporte_valido" CHECK ("cultivos"."perdidas"."soporte" in ('acta_notarial', 'acta_de_la_sat', 'denuncia', 'informe_tecnico', 'ninguno')),
	CONSTRAINT "perdidas_otra_con_detalle" CHECK ("cultivos"."perdidas"."causa" <> 'otra' or "cultivos"."perdidas"."detalle" is not null),
	CONSTRAINT "perdidas_superficie_valida" CHECK ("cultivos"."perdidas"."superficie_afectada_m_2" > 0),
	CONSTRAINT "perdidas_porcentaje_valido" CHECK ("cultivos"."perdidas"."porcentaje" is null or "cultivos"."perdidas"."porcentaje" between 0.01 and 100),
	CONSTRAINT "perdidas_monto_valido" CHECK ("cultivos"."perdidas"."monto" > 0),
	CONSTRAINT "perdidas_detalle_valido" CHECK (("cultivos"."perdidas"."detalle" is null or (char_length("cultivos"."perdidas"."detalle") between 1 and 300 and "cultivos"."perdidas"."detalle" = btrim("cultivos"."perdidas"."detalle")))),
	CONSTRAINT "perdidas_referencia_valida" CHECK (("cultivos"."perdidas"."referencia_del_soporte" is null or (char_length("cultivos"."perdidas"."referencia_del_soporte") between 1 and 120 and "cultivos"."perdidas"."referencia_del_soporte" = btrim("cultivos"."perdidas"."referencia_del_soporte")))),
	CONSTRAINT "perdidas_anulacion_completa" CHECK (("cultivos"."perdidas"."estado" = 'anulada') = ("cultivos"."perdidas"."anulado_en" is not null) and ("cultivos"."perdidas"."anulado_en" is not null) = ("cultivos"."perdidas"."anulado_por" is not null) and ("cultivos"."perdidas"."anulado_por" is not null) = ("cultivos"."perdidas"."motivo_de_anulacion" is not null)),
	CONSTRAINT "perdidas_motivo_de_anulacion_rango" CHECK ("cultivos"."perdidas"."motivo_de_anulacion" is null or char_length("cultivos"."perdidas"."motivo_de_anulacion") between 1 and 300),
	CONSTRAINT "perdidas_fecha_de_anulacion_de_su_estado" CHECK (("cultivos"."perdidas"."estado" = 'anulada') = ("cultivos"."perdidas"."fecha_de_anulacion" is not null)),
	CONSTRAINT "perdidas_fecha_de_anulacion_valida" CHECK ("cultivos"."perdidas"."fecha_de_anulacion" is null or "cultivos"."perdidas"."fecha_de_anulacion" >= "cultivos"."perdidas"."fecha")
);
--> statement-breakpoint
ALTER TABLE "cultivos"."perdidas" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cultivos"."renglones_de_cosecha" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"cosecha_id" uuid NOT NULL,
	"localidad_id" uuid NOT NULL,
	"bodega_id" uuid NOT NULL,
	"articulo_id" uuid NOT NULL,
	"papel" text NOT NULL,
	"precio_de_referencia" numeric(15, 6),
	"costos_de_venta_estimados" numeric(5, 2),
	"cuenta_en_produccion" boolean DEFAULT false NOT NULL,
	"lote_id" uuid,
	"cantidad" numeric(14, 4) NOT NULL,
	"calidad" text,
	"costo_unitario_provisional" numeric(15, 6) NOT NULL,
	"costo" numeric(14, 2) NOT NULL,
	"movimiento_id" uuid NOT NULL,
	"metodo_de_medicion" text DEFAULT 'bascula' NOT NULL,
	"volumen_m_3" numeric(12, 3),
	"densidad_tm_3" numeric(6, 3),
	"merma_normal_pct" numeric(5, 2),
	"cantidad_bruta" numeric(14, 4),
	"humedad_pct" numeric(5, 2),
	"boleta_de_bascula" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "renglones_de_cosecha_movimiento_unico" UNIQUE("movimiento_id"),
	CONSTRAINT "renglones_de_cosecha_papel_valido" CHECK ("cultivos"."renglones_de_cosecha"."papel" in ('principal', 'coproducto', 'subproducto')),
	CONSTRAINT "renglones_de_cosecha_cantidad_valida" CHECK ("cultivos"."renglones_de_cosecha"."cantidad" > 0),
	CONSTRAINT "renglones_de_cosecha_costo_valido" CHECK ("cultivos"."renglones_de_cosecha"."costo" >= 0 and "cultivos"."renglones_de_cosecha"."costo_unitario_provisional" >= 0),
	CONSTRAINT "renglones_de_cosecha_precio_valido" CHECK ("cultivos"."renglones_de_cosecha"."precio_de_referencia" is null or "cultivos"."renglones_de_cosecha"."precio_de_referencia" > 0),
	CONSTRAINT "renglones_de_cosecha_calidad_valida" CHECK (("cultivos"."renglones_de_cosecha"."calidad" is null or (char_length("cultivos"."renglones_de_cosecha"."calidad") between 1 and 40 and "cultivos"."renglones_de_cosecha"."calidad" = btrim("cultivos"."renglones_de_cosecha"."calidad")))),
	CONSTRAINT "renglones_de_cosecha_metodo_valido" CHECK ("cultivos"."renglones_de_cosecha"."metodo_de_medicion" in ('bascula', 'volumen', 'conteo', 'estimado')),
	CONSTRAINT "renglones_de_cosecha_volumen_completo" CHECK (("cultivos"."renglones_de_cosecha"."metodo_de_medicion" = 'volumen') = ("cultivos"."renglones_de_cosecha"."volumen_m_3" is not null and "cultivos"."renglones_de_cosecha"."densidad_tm_3" is not null) and ("cultivos"."renglones_de_cosecha"."volumen_m_3" is null) = ("cultivos"."renglones_de_cosecha"."densidad_tm_3" is null) and ("cultivos"."renglones_de_cosecha"."volumen_m_3" is null or "cultivos"."renglones_de_cosecha"."volumen_m_3" > 0) and ("cultivos"."renglones_de_cosecha"."densidad_tm_3" is null or "cultivos"."renglones_de_cosecha"."densidad_tm_3" between 0.1 and 2)),
	CONSTRAINT "renglones_de_cosecha_merma_valida" CHECK ("cultivos"."renglones_de_cosecha"."merma_normal_pct" is null or "cultivos"."renglones_de_cosecha"."merma_normal_pct" between 0 and 90),
	CONSTRAINT "renglones_de_cosecha_bruta_valida" CHECK ("cultivos"."renglones_de_cosecha"."cantidad_bruta" is null or "cultivos"."renglones_de_cosecha"."cantidad_bruta" >= "cultivos"."renglones_de_cosecha"."cantidad"),
	CONSTRAINT "renglones_de_cosecha_humedad_valida" CHECK ("cultivos"."renglones_de_cosecha"."humedad_pct" is null or "cultivos"."renglones_de_cosecha"."humedad_pct" between 0 and 100),
	CONSTRAINT "renglones_de_cosecha_boleta_valida" CHECK (("cultivos"."renglones_de_cosecha"."boleta_de_bascula" is null or (char_length("cultivos"."renglones_de_cosecha"."boleta_de_bascula") between 1 and 40 and "cultivos"."renglones_de_cosecha"."boleta_de_bascula" = btrim("cultivos"."renglones_de_cosecha"."boleta_de_bascula"))))
);
--> statement-breakpoint
ALTER TABLE "cultivos"."renglones_de_cosecha" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "cultivos"."cosechas" ADD CONSTRAINT "cosechas_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."cosechas" ADD CONSTRAINT "cosechas_ciclo_fk" FOREIGN KEY ("ciclo_id","empresa_id","localidad_id") REFERENCES "cultivos"."ciclos"("id","empresa_id","localidad_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."cosechas" ADD CONSTRAINT "cosechas_bodega_fk" FOREIGN KEY ("bodega_id","empresa_id") REFERENCES "inventarios"."bodegas"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."cosechas" ADD CONSTRAINT "cosechas_documento_de_inventario_fk" FOREIGN KEY ("documento_de_inventario_id","empresa_id") REFERENCES "inventarios"."documentos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."perdidas_de_parcelas" ADD CONSTRAINT "perdidas_de_parcelas_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."perdidas_de_parcelas" ADD CONSTRAINT "perdidas_de_parcelas_perdida_fk" FOREIGN KEY ("perdida_id","empresa_id","localidad_id") REFERENCES "cultivos"."perdidas"("id","empresa_id","localidad_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."perdidas_de_parcelas" ADD CONSTRAINT "perdidas_de_parcelas_parcela_del_ciclo_fk" FOREIGN KEY ("ciclo_id","parcela_id","empresa_id") REFERENCES "cultivos"."parcelas_de_ciclos"("ciclo_id","parcela_id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."perdidas" ADD CONSTRAINT "perdidas_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."perdidas" ADD CONSTRAINT "perdidas_ciclo_fk" FOREIGN KEY ("ciclo_id","empresa_id","localidad_id") REFERENCES "cultivos"."ciclos"("id","empresa_id","localidad_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."renglones_de_cosecha" ADD CONSTRAINT "renglones_de_cosecha_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."renglones_de_cosecha" ADD CONSTRAINT "renglones_de_cosecha_cosecha_fk" FOREIGN KEY ("cosecha_id","empresa_id","localidad_id","bodega_id") REFERENCES "cultivos"."cosechas"("id","empresa_id","localidad_id","bodega_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."renglones_de_cosecha" ADD CONSTRAINT "renglones_de_cosecha_articulo_fk" FOREIGN KEY ("articulo_id","empresa_id") REFERENCES "inventarios"."articulos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."renglones_de_cosecha" ADD CONSTRAINT "renglones_de_cosecha_lote_fk" FOREIGN KEY ("lote_id","empresa_id") REFERENCES "inventarios"."lotes"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."renglones_de_cosecha" ADD CONSTRAINT "renglones_de_cosecha_movimiento_fk" FOREIGN KEY ("movimiento_id","empresa_id") REFERENCES "inventarios"."movimientos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "cosechas_ciclo_fecha_idx" ON "cultivos"."cosechas" USING btree ("ciclo_id","fecha");--> statement-breakpoint
CREATE INDEX "cosechas_empresa_fecha_idx" ON "cultivos"."cosechas" USING btree ("empresa_id","localidad_id","fecha");--> statement-breakpoint
CREATE INDEX "cosechas_bodega_idx" ON "cultivos"."cosechas" USING btree ("bodega_id");--> statement-breakpoint
CREATE INDEX "perdidas_de_parcelas_parcela_idx" ON "cultivos"."perdidas_de_parcelas" USING btree ("parcela_id");--> statement-breakpoint
CREATE INDEX "perdidas_ciclo_fecha_idx" ON "cultivos"."perdidas" USING btree ("ciclo_id","fecha");--> statement-breakpoint
CREATE INDEX "perdidas_empresa_fecha_idx" ON "cultivos"."perdidas" USING btree ("empresa_id","localidad_id","fecha");--> statement-breakpoint
CREATE INDEX "renglones_de_cosecha_cosecha_idx" ON "cultivos"."renglones_de_cosecha" USING btree ("cosecha_id");--> statement-breakpoint
CREATE INDEX "renglones_de_cosecha_articulo_lote_idx" ON "cultivos"."renglones_de_cosecha" USING btree ("articulo_id","lote_id");--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cultivos"."cosechas" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "cultivos"."cosechas" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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
CREATE POLICY "alcance_inventarios_bodegas" ON "cultivos"."cosechas" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('inventarios.bodegas' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or bodega_id in (
      select a.bodega_id from inventarios.accesos_a_bodegas a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) WITH CHECK ('inventarios.bodegas' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or bodega_id in (
      select a.bodega_id from inventarios.accesos_a_bodegas a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    ));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cultivos"."perdidas_de_parcelas" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "cultivos"."perdidas_de_parcelas" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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
CREATE POLICY "aislamiento_por_empresa" ON "cultivos"."perdidas" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "cultivos"."perdidas" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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
CREATE POLICY "aislamiento_por_empresa" ON "cultivos"."renglones_de_cosecha" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_empresas_localidades" ON "cultivos"."renglones_de_cosecha" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('empresas.localidades' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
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
CREATE POLICY "alcance_inventarios_bodegas" ON "cultivos"."renglones_de_cosecha" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('inventarios.bodegas' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or bodega_id in (
      select a.bodega_id from inventarios.accesos_a_bodegas a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) WITH CHECK ('inventarios.bodegas' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or bodega_id in (
      select a.bodega_id from inventarios.accesos_a_bodegas a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    ));