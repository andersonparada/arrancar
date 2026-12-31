CREATE TABLE "cuentas_por_cobrar"."cierres_sin_factura" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"venta_id" uuid NOT NULL,
	"certificacion_id" uuid NOT NULL,
	"motivo" text NOT NULL,
	"constancia_archivo_id" uuid NOT NULL,
	"autorizada_por" uuid NOT NULL,
	"autorizacion_id" uuid NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "cierres_sin_factura_motivo_valido" CHECK (length(trim("cuentas_por_cobrar"."cierres_sin_factura"."motivo")) between 1 and 300)
);
--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."cierres_sin_factura" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."autorizaciones_de_caja" DROP CONSTRAINT "autorizaciones_de_caja_accion_valida";--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."cierres_sin_factura" ADD CONSTRAINT "cierres_sin_factura_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."cierres_sin_factura" ADD CONSTRAINT "cierres_sin_factura_autorizada_por_usuarios_id_fk" FOREIGN KEY ("autorizada_por") REFERENCES "core"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."cierres_sin_factura" ADD CONSTRAINT "cierres_sin_factura_venta_fk" FOREIGN KEY ("venta_id","empresa_id") REFERENCES "cuentas_por_cobrar"."ventas"("id","empresa_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."cierres_sin_factura" ADD CONSTRAINT "cierres_sin_factura_certificacion_fk" FOREIGN KEY ("certificacion_id","empresa_id") REFERENCES "cuentas_por_cobrar"."certificaciones_fel"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "cierres_sin_factura_venta_unica" ON "cuentas_por_cobrar"."cierres_sin_factura" USING btree ("venta_id");--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."autorizaciones_de_caja" ADD CONSTRAINT "autorizaciones_de_caja_accion_valida" CHECK ("cuentas_por_cobrar"."autorizaciones_de_caja"."accion" in ('anular_venta', 'anular_recibo', 'anular_arqueo', 'retiro', 'gasto', 'descuento', 'exceder_limite', 'devolver_otro_medio', 'aceptar_turno', 'aceptar_devolucion', 'anular_cobro_directo', 'cobro_directo_sobre_tope', 'devolver_saldo_directo', 'apagar_funcion', 'retrofechar_a_anio_cerrado', 'vender_lote_vencido', 'devolver_con_aprobacion', 'corregir_deposito', 'devolver_venta', 'anular_devolucion_de_venta', 'cerrar_sin_factura'));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cuentas_por_cobrar"."cierres_sin_factura" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
-- FEL-C18A: la que la SAT rechazó también se sustituye por una hecha fuera del sistema; la venta pasa entonces a
-- transcrita. Fuera de ese caso rige lo de la 0077.
CREATE OR REPLACE FUNCTION cuentas_por_cobrar.proteger_certificacion_de_venta() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  sustituye boolean := false;
BEGIN
  IF old.certificacion_id IS NOT NULL AND new.certificacion_id IS DISTINCT FROM old.certificacion_id THEN
    sustituye := EXISTS (
      SELECT 1
      FROM cuentas_por_cobrar.certificaciones_fel rechazada
      JOIN cuentas_por_cobrar.certificaciones_fel sustituta
        ON sustituta.documento_de_libro_id = rechazada.documento_de_libro_id
      WHERE rechazada.id = old.certificacion_id AND rechazada.estado_sat = 'rechazado'
        AND sustituta.id = new.certificacion_id AND sustituta.estado_sat = 'vigente'
        AND sustituta.medio IN ('certificador', 'transcripcion'));
    IF NOT sustituye THEN
      RAISE EXCEPTION 'certificacion_fel_inmutable' USING ERRCODE = 'AR002';
    END IF;
  END IF;
  IF (old.estado_fiscal IN ('certificado', 'aceptado', 'transcrito', 'importado')
      AND new.estado_fiscal IS DISTINCT FROM old.estado_fiscal
      AND NOT (old.estado_fiscal = 'certificado' AND new.estado_fiscal = 'aceptado')
      AND NOT (sustituye AND old.estado_fiscal = 'certificado' AND new.estado_fiscal = 'transcrito'))
     OR (new.estado_fiscal = 'importado' AND old.estado_fiscal <> 'importado') THEN
    RAISE EXCEPTION 'certificacion_fel_inmutable' USING ERRCODE = 'AR002';
  END IF;
  RETURN new;
END $$;
