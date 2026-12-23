-- El soporte ya se puede corregir o retirar (INV-SF); la causa y el soporte de origen quedan fijos.
DROP TRIGGER lineas_de_ajuste_soporte_firme ON "inventarios"."lineas_de_ajuste";
--> statement-breakpoint
DROP TRIGGER lineas_de_ajuste_movimiento_fijo ON "inventarios"."lineas_de_ajuste";
--> statement-breakpoint
CREATE TABLE "inventarios"."archivos_desligados" (
	"empresa_id" uuid NOT NULL,
	"archivo_id" uuid NOT NULL,
	"linea_de_ajuste_id" uuid NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "archivos_desligados_pk" PRIMARY KEY("archivo_id","linea_de_ajuste_id")
);
--> statement-breakpoint
ALTER TABLE "inventarios"."archivos_desligados" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "inventarios"."lineas_de_ajuste" ADD COLUMN "soporte_fecha" date;
--> statement-breakpoint
ALTER TABLE "inventarios"."lineas_de_ajuste" ADD COLUMN "factura_resolucion" text;
--> statement-breakpoint
ALTER TABLE "inventarios"."lineas_de_ajuste" ADD COLUMN "serie_fel" text;
--> statement-breakpoint
ALTER TABLE "inventarios"."lineas_de_ajuste" ADD COLUMN "numero_fel" text;
--> statement-breakpoint
ALTER TABLE "inventarios"."lineas_de_ajuste" ADD COLUMN "autorizacion_fel" uuid;
--> statement-breakpoint
ALTER TABLE "inventarios"."lineas_de_ajuste" ADD COLUMN "sin_factura_por" text;
--> statement-breakpoint
ALTER TABLE "inventarios"."lineas_de_ajuste" ADD COLUMN "motivo_sin_factura" text;
--> statement-breakpoint
ALTER TABLE "inventarios"."lineas_de_ajuste" ADD COLUMN "factura_resuelta_en" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "inventarios"."lineas_de_ajuste" ADD COLUMN "factura_resuelta_por" uuid;
--> statement-breakpoint
ALTER TABLE "inventarios"."lineas_de_ajuste" ADD COLUMN "origen_con_soporte" boolean;
--> statement-breakpoint
-- Los faltantes aprobados antes de CT-INV (0030) quedaron sin decir si tienen soporte.
UPDATE inventarios.lineas_de_ajuste l
   SET con_soporte = (l.soporte_numero IS NOT NULL AND l.soporte_archivo_id IS NOT NULL)
  FROM inventarios.ajustes a
 WHERE a.id = l.ajuste_id AND a.estado IN ('aprobado', 'anulado') AND l.cantidad < 0 AND l.con_soporte IS NULL;
--> statement-breakpoint
-- El soporte que tenía el faltante al aprobarse su error de registro. El mismo día no se sabe cuál fue primero: queda en sí.
UPDATE inventarios.lineas_de_ajuste e
   SET origen_con_soporte = CASE
         WHEN f.con_soporte AND (a.aprobado_en AT TIME ZONE 'America/Guatemala')::date < f.soporte_completado_el
         THEN false ELSE f.con_soporte END
  FROM inventarios.lineas_de_ajuste f, inventarios.ajustes a
 WHERE a.id = e.ajuste_id AND a.estado IN ('aprobado', 'anulado') AND e.causa = 'error_de_registro'
   AND f.movimiento_id = e.movimiento_de_origen_id AND f.cantidad < 0;
--> statement-breakpoint
ALTER TABLE "inventarios"."lineas_de_ajuste" ADD CONSTRAINT "lineas_de_ajuste_id_empresa_unico" UNIQUE("id","empresa_id");
--> statement-breakpoint
ALTER TABLE "inventarios"."lineas_de_ajuste" ADD CONSTRAINT "lineas_de_ajuste_soporte_al_aprobar" CHECK ("inventarios"."lineas_de_ajuste"."movimiento_id" is null or "inventarios"."lineas_de_ajuste"."cantidad" > 0 or "inventarios"."lineas_de_ajuste"."con_soporte" is not null);
--> statement-breakpoint
ALTER TABLE "inventarios"."lineas_de_ajuste" ADD CONSTRAINT "lineas_de_ajuste_soporte_segun_sus_datos" CHECK ("inventarios"."lineas_de_ajuste"."con_soporte" is null or "inventarios"."lineas_de_ajuste"."con_soporte" = ("inventarios"."lineas_de_ajuste"."soporte_numero" is not null and "inventarios"."lineas_de_ajuste"."soporte_archivo_id" is not null));
--> statement-breakpoint
ALTER TABLE "inventarios"."lineas_de_ajuste" ADD CONSTRAINT "lineas_de_ajuste_soporte_fecha" CHECK ("inventarios"."lineas_de_ajuste"."soporte_fecha" is null or ("inventarios"."lineas_de_ajuste"."cantidad" < 0 and "inventarios"."lineas_de_ajuste"."soporte_numero" is not null));
--> statement-breakpoint
ALTER TABLE "inventarios"."lineas_de_ajuste" ADD CONSTRAINT "lineas_de_ajuste_origen_con_soporte" CHECK ("inventarios"."lineas_de_ajuste"."origen_con_soporte" is null or "inventarios"."lineas_de_ajuste"."causa" = 'error_de_registro');
--> statement-breakpoint
ALTER TABLE "inventarios"."lineas_de_ajuste" ADD CONSTRAINT "lineas_de_ajuste_marca_solo_faltante" CHECK (not "inventarios"."lineas_de_ajuste"."requiere_factura" or "inventarios"."lineas_de_ajuste"."cantidad" < 0);
--> statement-breakpoint
ALTER TABLE "inventarios"."lineas_de_ajuste" ADD CONSTRAINT "lineas_de_ajuste_factura_resolucion" CHECK ("inventarios"."lineas_de_ajuste"."factura_resolucion" is null or ("inventarios"."lineas_de_ajuste"."requiere_factura" and "inventarios"."lineas_de_ajuste"."factura_resolucion" in ('facturado', 'no_se_factura')));
--> statement-breakpoint
ALTER TABLE "inventarios"."lineas_de_ajuste" ADD CONSTRAINT "lineas_de_ajuste_factura_anotada" CHECK (coalesce("inventarios"."lineas_de_ajuste"."factura_resolucion" = 'facturado', false) = ("inventarios"."lineas_de_ajuste"."numero_fel" is not null) and ("inventarios"."lineas_de_ajuste"."numero_fel" is null) = ("inventarios"."lineas_de_ajuste"."autorizacion_fel" is null) and ("inventarios"."lineas_de_ajuste"."serie_fel" is null or "inventarios"."lineas_de_ajuste"."numero_fel" is not null));
--> statement-breakpoint
ALTER TABLE "inventarios"."lineas_de_ajuste" ADD CONSTRAINT "lineas_de_ajuste_factura_resuelta" CHECK (("inventarios"."lineas_de_ajuste"."factura_resolucion" is null) = ("inventarios"."lineas_de_ajuste"."factura_resuelta_en" is null) and ("inventarios"."lineas_de_ajuste"."factura_resuelta_en" is null) = ("inventarios"."lineas_de_ajuste"."factura_resuelta_por" is null));
--> statement-breakpoint
ALTER TABLE "inventarios"."lineas_de_ajuste" ADD CONSTRAINT "lineas_de_ajuste_sin_factura_con_motivo" CHECK (coalesce("inventarios"."lineas_de_ajuste"."factura_resolucion" = 'no_se_factura', false) = ("inventarios"."lineas_de_ajuste"."sin_factura_por" is not null) and ("inventarios"."lineas_de_ajuste"."sin_factura_por" is null) = ("inventarios"."lineas_de_ajuste"."motivo_sin_factura" is null));
--> statement-breakpoint
ALTER TABLE "inventarios"."lineas_de_ajuste" ADD CONSTRAINT "lineas_de_ajuste_sin_factura_admitida" CHECK ("inventarios"."lineas_de_ajuste"."sin_factura_por" is null or "inventarios"."lineas_de_ajuste"."sin_factura_por" in ('sin_debito_fiscal', 'sin_costo') or ("inventarios"."lineas_de_ajuste"."sin_factura_por" = 'causa_exceptuada' and "inventarios"."lineas_de_ajuste"."causa" in ('perecedero_o_vencimiento', 'caso_fortuito', 'robo_o_hurto') and "inventarios"."lineas_de_ajuste"."con_soporte" is true));
--> statement-breakpoint
ALTER TABLE "inventarios"."lineas_de_ajuste" ADD CONSTRAINT "lineas_de_ajuste_serie_fel_largo" CHECK ("inventarios"."lineas_de_ajuste"."serie_fel" is null or char_length(btrim("inventarios"."lineas_de_ajuste"."serie_fel")) between 1 and 60);
--> statement-breakpoint
ALTER TABLE "inventarios"."lineas_de_ajuste" ADD CONSTRAINT "lineas_de_ajuste_numero_fel_largo" CHECK ("inventarios"."lineas_de_ajuste"."numero_fel" is null or char_length(btrim("inventarios"."lineas_de_ajuste"."numero_fel")) between 1 and 60);
--> statement-breakpoint
ALTER TABLE "inventarios"."lineas_de_ajuste" ADD CONSTRAINT "lineas_de_ajuste_motivo_sin_factura_largo" CHECK ("inventarios"."lineas_de_ajuste"."motivo_sin_factura" is null or char_length(btrim("inventarios"."lineas_de_ajuste"."motivo_sin_factura")) between 1 and 300);
--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "inventarios"."archivos_desligados" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);
--> statement-breakpoint
ALTER TABLE "inventarios"."archivos_desligados" ADD CONSTRAINT "archivos_desligados_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "inventarios"."archivos_desligados" ADD CONSTRAINT "archivos_desligados_archivo_fk" FOREIGN KEY ("archivo_id","empresa_id") REFERENCES "core"."archivos"("id","empresa_id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "inventarios"."archivos_desligados" ADD CONSTRAINT "archivos_desligados_linea_fk" FOREIGN KEY ("linea_de_ajuste_id","empresa_id") REFERENCES "inventarios"."lineas_de_ajuste"("id","empresa_id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX "archivos_desligados_linea_idx" ON "inventarios"."archivos_desligados" USING btree ("linea_de_ajuste_id");
--> statement-breakpoint
CREATE INDEX "lineas_de_ajuste_por_facturar_idx" ON "inventarios"."lineas_de_ajuste" USING btree ("empresa_id","ajuste_id") WHERE "inventarios"."lineas_de_ajuste"."requiere_factura" and ("inventarios"."lineas_de_ajuste"."factura_resolucion" is null or "inventarios"."lineas_de_ajuste"."sin_factura_por" = 'sin_costo');
--> statement-breakpoint
-- Quien hoy aprueba ajustes puede anotar la factura, por rol o por permiso directo.
INSERT INTO core.rol_permisos (rol_id, permiso)
SELECT DISTINCT rol_id, 'inventarios.ajustes.facturar' FROM core.rol_permisos WHERE permiso = 'inventarios.ajustes.aprobar'
ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO core.usuario_permisos (cuenta_id, usuario_id, permiso)
SELECT DISTINCT cuenta_id, usuario_id, 'inventarios.ajustes.facturar' FROM core.usuario_permisos WHERE permiso = 'inventarios.ajustes.aprobar'
ON CONFLICT DO NOTHING;
--> statement-breakpoint
CREATE TRIGGER lineas_de_ajuste_movimiento_fijo BEFORE UPDATE ON "inventarios"."lineas_de_ajuste"
FOR EACH ROW WHEN (old.movimiento_id IS NOT NULL) EXECUTE FUNCTION core.proteger_columnas('movimiento_id', 'causa', 'origen_con_soporte');
--> statement-breakpoint
CREATE TRIGGER lineas_de_ajuste_marca_firme BEFORE UPDATE ON "inventarios"."lineas_de_ajuste"
FOR EACH ROW WHEN (old.requiere_factura AND NOT new.requiere_factura) EXECUTE FUNCTION core.proteger_columnas('requiere_factura');
