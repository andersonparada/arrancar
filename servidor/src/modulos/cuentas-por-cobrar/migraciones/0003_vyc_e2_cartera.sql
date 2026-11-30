-- Los únicos que usan las llaves compuestas de abajo van primero: drizzle-kit los deja al final.
ALTER TABLE "cuentas_por_cobrar"."movimientos_de_caja" ADD CONSTRAINT "movimientos_de_caja_id_caja_empresa_tipo_unico" UNIQUE("id","caja_id","empresa_id","tipo");--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."pagos_de_venta" ADD CONSTRAINT "pagos_de_venta_id_caja_empresa_unico" UNIQUE("id","caja_id","empresa_id");--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."ventas" ADD CONSTRAINT "ventas_id_empresa_cliente_unico" UNIQUE("id","empresa_id","cliente_id");--> statement-breakpoint
CREATE TABLE "cuentas_por_cobrar"."ajustes_de_saldo" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"cliente_id" uuid NOT NULL,
	"documento_id" uuid NOT NULL,
	"monto" numeric(14, 2) NOT NULL,
	"fecha" date NOT NULL,
	"causa" text NOT NULL,
	"motivo" text NOT NULL,
	"cobro_id" uuid,
	"trasladado_de_id" uuid,
	"moneda" char(3) DEFAULT 'GTQ' NOT NULL,
	"tipo_de_cambio" numeric(16, 8) DEFAULT '1' NOT NULL,
	"estado" text DEFAULT 'vigente' NOT NULL,
	"anulado_en" timestamp with time zone,
	"anulado_por" uuid,
	"motivo_de_anulacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "ajustes_de_saldo_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "ajustes_de_saldo_monto_positivo" CHECK ("cuentas_por_cobrar"."ajustes_de_saldo"."monto" > 0),
	CONSTRAINT "ajustes_de_saldo_causa_valida" CHECK ("cuentas_por_cobrar"."ajustes_de_saldo"."causa" in ('diferencia_menor', 'baja_de_abono')),
	CONSTRAINT "ajustes_de_saldo_cobro_solo_en_diferencia" CHECK ("cuentas_por_cobrar"."ajustes_de_saldo"."cobro_id" is null or "cuentas_por_cobrar"."ajustes_de_saldo"."causa" = 'diferencia_menor'),
	CONSTRAINT "ajustes_de_saldo_estado_valido" CHECK ("cuentas_por_cobrar"."ajustes_de_saldo"."estado" in ('vigente', 'anulado')),
	CONSTRAINT "ajustes_de_saldo_motivo_largo" CHECK (char_length(btrim("cuentas_por_cobrar"."ajustes_de_saldo"."motivo")) between 1 and 300),
	CONSTRAINT "ajustes_de_saldo_solo_quetzales" CHECK ("cuentas_por_cobrar"."ajustes_de_saldo"."moneda" = 'GTQ' and "cuentas_por_cobrar"."ajustes_de_saldo"."tipo_de_cambio" = 1),
	CONSTRAINT "ajustes_de_saldo_anulacion_completa" CHECK (("cuentas_por_cobrar"."ajustes_de_saldo"."estado" = 'anulado') = (num_nonnulls("cuentas_por_cobrar"."ajustes_de_saldo"."anulado_en", "cuentas_por_cobrar"."ajustes_de_saldo"."anulado_por", "cuentas_por_cobrar"."ajustes_de_saldo"."motivo_de_anulacion") = 3)),
	CONSTRAINT "ajustes_de_saldo_motivo_de_anulacion_largo" CHECK ("cuentas_por_cobrar"."ajustes_de_saldo"."motivo_de_anulacion" is null or char_length(btrim("cuentas_por_cobrar"."ajustes_de_saldo"."motivo_de_anulacion")) between 1 and 300)
);
--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."ajustes_de_saldo" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cuentas_por_cobrar"."aplicaciones_de_abonos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"abono_id" uuid NOT NULL,
	"cargo_id" uuid NOT NULL,
	"cliente_id" uuid NOT NULL,
	"monto" numeric(14, 2) NOT NULL,
	"fecha" date NOT NULL,
	"vigente" boolean DEFAULT true NOT NULL,
	"trasladada_de_id" uuid,
	"moneda" char(3) DEFAULT 'GTQ' NOT NULL,
	"tipo_de_cambio" numeric(16, 8) DEFAULT '1' NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "aplicaciones_de_abonos_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "aplicaciones_de_abonos_monto_positivo" CHECK ("cuentas_por_cobrar"."aplicaciones_de_abonos"."monto" > 0),
	CONSTRAINT "aplicaciones_de_abonos_distintos" CHECK ("cuentas_por_cobrar"."aplicaciones_de_abonos"."abono_id" <> "cuentas_por_cobrar"."aplicaciones_de_abonos"."cargo_id"),
	CONSTRAINT "aplicaciones_de_abonos_solo_quetzales" CHECK ("cuentas_por_cobrar"."aplicaciones_de_abonos"."moneda" = 'GTQ' and "cuentas_por_cobrar"."aplicaciones_de_abonos"."tipo_de_cambio" = 1)
);
--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."aplicaciones_de_abonos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cuentas_por_cobrar"."aplicaciones_de_cobros" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"cobro_id" uuid NOT NULL,
	"cargo_id" uuid NOT NULL,
	"cliente_id" uuid NOT NULL,
	"monto" numeric(14, 2) NOT NULL,
	"fecha" date NOT NULL,
	"vigente" boolean DEFAULT true NOT NULL,
	"trasladada_de_id" uuid,
	"cruce_id" uuid,
	"moneda" char(3) DEFAULT 'GTQ' NOT NULL,
	"tipo_de_cambio" numeric(16, 8) DEFAULT '1' NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "aplicaciones_de_cobros_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "aplicaciones_de_cobros_monto_positivo" CHECK ("cuentas_por_cobrar"."aplicaciones_de_cobros"."monto" > 0),
	CONSTRAINT "aplicaciones_de_cobros_solo_quetzales" CHECK ("cuentas_por_cobrar"."aplicaciones_de_cobros"."moneda" = 'GTQ' and "cuentas_por_cobrar"."aplicaciones_de_cobros"."tipo_de_cambio" = 1)
);
--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."aplicaciones_de_cobros" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cuentas_por_cobrar"."castigos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"numero" integer NOT NULL,
	"anio_de_numero" integer NOT NULL,
	"cliente_id" uuid NOT NULL,
	"cargo_id" uuid NOT NULL,
	"fecha" date NOT NULL,
	"monto" numeric(14, 2) NOT NULL,
	"causa" text NOT NULL,
	"motivo" text NOT NULL,
	"respaldo" text NOT NULL,
	"archivo_id" uuid,
	"regimen_isr_de_la_empresa" text NOT NULL,
	"estado" text DEFAULT 'vigente' NOT NULL,
	"anulado_en" timestamp with time zone,
	"anulado_por" uuid,
	"motivo_de_anulacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "castigos_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "castigos_numero_unico" UNIQUE("empresa_id","anio_de_numero","numero"),
	CONSTRAINT "castigos_monto_positivo" CHECK ("cuentas_por_cobrar"."castigos"."monto" > 0),
	CONSTRAINT "castigos_numero_positivo" CHECK ("cuentas_por_cobrar"."castigos"."numero" > 0 and "cuentas_por_cobrar"."castigos"."anio_de_numero" >= 0),
	CONSTRAINT "castigos_causa_valida" CHECK ("cuentas_por_cobrar"."castigos"."causa" in ('gestion_agotada', 'cobro_judicial', 'prescripcion', 'insolvencia', 'otra')),
	CONSTRAINT "castigos_estado_valido" CHECK ("cuentas_por_cobrar"."castigos"."estado" in ('vigente', 'anulado')),
	CONSTRAINT "castigos_motivo_largo" CHECK (char_length(btrim("cuentas_por_cobrar"."castigos"."motivo")) between 1 and 500),
	CONSTRAINT "castigos_respaldo_largo" CHECK (char_length(btrim("cuentas_por_cobrar"."castigos"."respaldo")) between 1 and 200),
	CONSTRAINT "castigos_regimen_largo" CHECK (char_length(btrim("cuentas_por_cobrar"."castigos"."regimen_isr_de_la_empresa")) between 1 and 40),
	CONSTRAINT "castigos_anulacion_completa" CHECK (("cuentas_por_cobrar"."castigos"."estado" = 'anulado') = (num_nonnulls("cuentas_por_cobrar"."castigos"."anulado_en", "cuentas_por_cobrar"."castigos"."anulado_por", "cuentas_por_cobrar"."castigos"."motivo_de_anulacion") = 3)),
	CONSTRAINT "castigos_motivo_de_anulacion_largo" CHECK ("cuentas_por_cobrar"."castigos"."motivo_de_anulacion" is null or char_length(btrim("cuentas_por_cobrar"."castigos"."motivo_de_anulacion")) between 1 and 300)
);
--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."castigos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cuentas_por_cobrar"."recuperaciones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"castigo_id" uuid NOT NULL,
	"fecha" date NOT NULL,
	"monto" numeric(14, 2) NOT NULL,
	"motivo" text NOT NULL,
	"estado" text DEFAULT 'vigente' NOT NULL,
	"anulado_en" timestamp with time zone,
	"anulado_por" uuid,
	"motivo_de_anulacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "recuperaciones_monto_positivo" CHECK ("cuentas_por_cobrar"."recuperaciones"."monto" > 0),
	CONSTRAINT "recuperaciones_estado_valido" CHECK ("cuentas_por_cobrar"."recuperaciones"."estado" in ('vigente', 'anulado')),
	CONSTRAINT "recuperaciones_motivo_largo" CHECK (char_length(btrim("cuentas_por_cobrar"."recuperaciones"."motivo")) between 1 and 300),
	CONSTRAINT "recuperaciones_anulacion_completa" CHECK (("cuentas_por_cobrar"."recuperaciones"."estado" = 'anulado') = (num_nonnulls("cuentas_por_cobrar"."recuperaciones"."anulado_en", "cuentas_por_cobrar"."recuperaciones"."anulado_por", "cuentas_por_cobrar"."recuperaciones"."motivo_de_anulacion") = 3)),
	CONSTRAINT "recuperaciones_motivo_de_anulacion_largo" CHECK ("cuentas_por_cobrar"."recuperaciones"."motivo_de_anulacion" is null or char_length(btrim("cuentas_por_cobrar"."recuperaciones"."motivo_de_anulacion")) between 1 and 300)
);
--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."recuperaciones" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cuentas_por_cobrar"."cobros" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"cuenta_id" uuid DEFAULT nullif(current_setting('app.cuenta_id', true), '')::uuid NOT NULL,
	"cliente_id" uuid NOT NULL,
	"clase_de_recibo" text DEFAULT 'cobro' NOT NULL,
	"numeracion_id" uuid,
	"documento_de_recibo" text GENERATED ALWAYS AS (case clase_de_recibo when 'cobro' then 'recibo_de_cobro' else 'recibo_de_pago' end) STORED,
	"numero" integer NOT NULL,
	"anio_de_numero" integer NOT NULL,
	"numero_impreso" text,
	"forma" text NOT NULL,
	"medio" text,
	"fecha" date NOT NULL,
	"monto" numeric(14, 2) NOT NULL,
	"movimiento_id" uuid,
	"referencia" text,
	"banco_del_cheque" text,
	"comision" numeric(14, 2),
	"motivo" text,
	"moneda" char(3) DEFAULT 'GTQ' NOT NULL,
	"tipo_de_cambio" numeric(16, 8) DEFAULT '1' NOT NULL,
	"estado" text DEFAULT 'vigente' NOT NULL,
	"fecha_de_anulacion" date,
	"anulado_en" timestamp with time zone,
	"anulado_por" uuid,
	"motivo_de_anulacion" text,
	"rechazado_en" timestamp with time zone,
	"rechazado_por" uuid,
	"motivo_de_rechazo" text,
	"fecha_de_rechazo" date,
	"movimiento_de_rechazo_id" uuid,
	"grupo_de_pago_id" uuid,
	"caja_id" uuid,
	"movimiento_de_caja_id" uuid,
	"tipo_de_movimiento_de_caja" text,
	"pago_de_venta_id" uuid,
	"naturaleza_de_anticipo" text,
	"referencia_de_contrato" text,
	"fecha_pactada_de_prestacion" date,
	"autorizacion_fel_de_anticipo" uuid,
	"serie_de_anticipo" text,
	"numero_de_anticipo" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "cobros_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "cobros_id_cliente_unico" UNIQUE("id","empresa_id","cliente_id"),
	CONSTRAINT "cobros_forma_valida" CHECK ("cuentas_por_cobrar"."cobros"."forma" in ('deposito', 'nota_ligada', 'solo_retenciones', 'cuenta_de_apertura', 'saldo_inicial', 'tarjeta', 'caja', 'directo')),
	CONSTRAINT "cobros_clase_de_recibo_valida" CHECK ("cuentas_por_cobrar"."cobros"."clase_de_recibo" in ('cobro', 'pago_de_control')),
	CONSTRAINT "cobros_medio_valido" CHECK ("cuentas_por_cobrar"."cobros"."medio" is null or "cuentas_por_cobrar"."cobros"."medio" in ('efectivo', 'cheque', 'transferencia', 'tarjeta')),
	CONSTRAINT "cobros_medio_obligatorio" CHECK ("cuentas_por_cobrar"."cobros"."forma" not in ('deposito', 'nota_ligada', 'caja', 'directo') or "cuentas_por_cobrar"."cobros"."medio" is not null),
	CONSTRAINT "cobros_monto_segun_forma" CHECK ("cuentas_por_cobrar"."cobros"."monto" >= 0 and ("cuentas_por_cobrar"."cobros"."forma" = 'solo_retenciones') = ("cuentas_por_cobrar"."cobros"."monto" = 0)),
	CONSTRAINT "cobros_movimiento_de_banco_segun_forma" CHECK (("cuentas_por_cobrar"."cobros"."forma" in ('deposito', 'nota_ligada', 'tarjeta')) = ("cuentas_por_cobrar"."cobros"."movimiento_id" is not null)),
	CONSTRAINT "cobros_referencia_en_directo" CHECK ("cuentas_por_cobrar"."cobros"."forma" <> 'directo' or "cuentas_por_cobrar"."cobros"."medio" = 'efectivo' or "cuentas_por_cobrar"."cobros"."referencia" is not null),
	CONSTRAINT "cobros_cheque_con_numero_y_banco" CHECK ("cuentas_por_cobrar"."cobros"."forma" not in ('caja', 'directo') or "cuentas_por_cobrar"."cobros"."medio" is distinct from 'cheque' or num_nonnulls("cuentas_por_cobrar"."cobros"."referencia", "cuentas_por_cobrar"."cobros"."banco_del_cheque") = 2),
	CONSTRAINT "cobros_comision_solo_en_tarjeta" CHECK ("cuentas_por_cobrar"."cobros"."comision" is null or ("cuentas_por_cobrar"."cobros"."forma" = 'tarjeta' and "cuentas_por_cobrar"."cobros"."comision" >= 0)),
	CONSTRAINT "cobros_motivo_en_apertura" CHECK ("cuentas_por_cobrar"."cobros"."forma" <> 'cuenta_de_apertura' or "cuentas_por_cobrar"."cobros"."motivo" is not null),
	CONSTRAINT "cobros_motivo_largo" CHECK ("cuentas_por_cobrar"."cobros"."motivo" is null or char_length(btrim("cuentas_por_cobrar"."cobros"."motivo")) between 1 and 300),
	CONSTRAINT "cobros_referencia_larga" CHECK ("cuentas_por_cobrar"."cobros"."referencia" is null or char_length(btrim("cuentas_por_cobrar"."cobros"."referencia")) between 1 and 100),
	CONSTRAINT "cobros_banco_del_cheque_largo" CHECK ("cuentas_por_cobrar"."cobros"."banco_del_cheque" is null or char_length(btrim("cuentas_por_cobrar"."cobros"."banco_del_cheque")) between 1 and 60),
	CONSTRAINT "cobros_solo_quetzales" CHECK ("cuentas_por_cobrar"."cobros"."moneda" = 'GTQ' and "cuentas_por_cobrar"."cobros"."tipo_de_cambio" = 1),
	CONSTRAINT "cobros_numero_positivo" CHECK ("cuentas_por_cobrar"."cobros"."numero" > 0 and "cuentas_por_cobrar"."cobros"."anio_de_numero" >= 0),
	CONSTRAINT "cobros_numeracion_segun_forma" CHECK (("cuentas_por_cobrar"."cobros"."forma" in ('saldo_inicial', 'cuenta_de_apertura')) = ("cuentas_por_cobrar"."cobros"."numeracion_id" is null)),
	CONSTRAINT "cobros_numero_impreso_con_numeracion" CHECK (("cuentas_por_cobrar"."cobros"."numeracion_id" is null) = ("cuentas_por_cobrar"."cobros"."numero_impreso" is null)),
	CONSTRAINT "cobros_numero_impreso_formato" CHECK ("cuentas_por_cobrar"."cobros"."numero_impreso" is null or "cuentas_por_cobrar"."cobros"."numero_impreso" ~ '^[A-Z0-9]{2,6}-([0-9]{4}-)?[0-9]{6,}$'),
	CONSTRAINT "cobros_numero_impreso_es_el_numero" CHECK ("cuentas_por_cobrar"."cobros"."numero_impreso" is null or "cuentas_por_cobrar"."cobros"."numero_impreso" ~ ('-0*' || "cuentas_por_cobrar"."cobros"."numero"::text || '$')),
	CONSTRAINT "cobros_numero_impreso_con_el_anio" CHECK ("cuentas_por_cobrar"."cobros"."numero_impreso" is null or "cuentas_por_cobrar"."cobros"."anio_de_numero" = 0 or "cuentas_por_cobrar"."cobros"."numero_impreso" like '%-' || "cuentas_por_cobrar"."cobros"."anio_de_numero" || '-%'),
	CONSTRAINT "cobros_estado_valido" CHECK ("cuentas_por_cobrar"."cobros"."estado" in ('vigente', 'anulado', 'rechazado')),
	CONSTRAINT "cobros_fecha_de_anulacion_coherente" CHECK (("cuentas_por_cobrar"."cobros"."estado" = 'anulado') = ("cuentas_por_cobrar"."cobros"."fecha_de_anulacion" is not null)),
	CONSTRAINT "cobros_rechazo_completo" CHECK (("cuentas_por_cobrar"."cobros"."estado" = 'rechazado') = (num_nonnulls("cuentas_por_cobrar"."cobros"."rechazado_en", "cuentas_por_cobrar"."cobros"."rechazado_por", "cuentas_por_cobrar"."cobros"."motivo_de_rechazo", "cuentas_por_cobrar"."cobros"."fecha_de_rechazo") = 4)),
	CONSTRAINT "cobros_rechazo_solo_de_cheques" CHECK ("cuentas_por_cobrar"."cobros"."estado" <> 'rechazado' or "cuentas_por_cobrar"."cobros"."medio" = 'cheque'),
	CONSTRAINT "cobros_movimiento_de_rechazo" CHECK (("cuentas_por_cobrar"."cobros"."movimiento_de_rechazo_id" is not null) = ("cuentas_por_cobrar"."cobros"."estado" = 'rechazado' and "cuentas_por_cobrar"."cobros"."movimiento_id" is not null)),
	CONSTRAINT "cobros_motivo_de_rechazo_largo" CHECK ("cuentas_por_cobrar"."cobros"."motivo_de_rechazo" is null or char_length(btrim("cuentas_por_cobrar"."cobros"."motivo_de_rechazo")) between 1 and 300),
	CONSTRAINT "cobros_anulacion_completa" CHECK (("cuentas_por_cobrar"."cobros"."estado" = 'anulado') = (num_nonnulls("cuentas_por_cobrar"."cobros"."anulado_en", "cuentas_por_cobrar"."cobros"."anulado_por", "cuentas_por_cobrar"."cobros"."motivo_de_anulacion") = 3)),
	CONSTRAINT "cobros_motivo_de_anulacion_largo" CHECK ("cuentas_por_cobrar"."cobros"."motivo_de_anulacion" is null or char_length(btrim("cuentas_por_cobrar"."cobros"."motivo_de_anulacion")) between 1 and 300),
	CONSTRAINT "cobros_caja_segun_forma" CHECK (("cuentas_por_cobrar"."cobros"."forma" = 'caja') = ("cuentas_por_cobrar"."cobros"."caja_id" is not null)),
	CONSTRAINT "cobros_tipo_de_movimiento_de_caja" CHECK ("cuentas_por_cobrar"."cobros"."tipo_de_movimiento_de_caja" is null or "cuentas_por_cobrar"."cobros"."tipo_de_movimiento_de_caja" = 'abono_de_cartera'),
	CONSTRAINT "cobros_movimiento_de_caja_con_tipo" CHECK (("cuentas_por_cobrar"."cobros"."movimiento_de_caja_id" is null) = ("cuentas_por_cobrar"."cobros"."tipo_de_movimiento_de_caja" is null)),
	CONSTRAINT "cobros_una_referencia_de_caja" CHECK (case when "cuentas_por_cobrar"."cobros"."forma" = 'caja' then num_nonnulls("cuentas_por_cobrar"."cobros"."movimiento_de_caja_id", "cuentas_por_cobrar"."cobros"."pago_de_venta_id") = 1 else num_nonnulls("cuentas_por_cobrar"."cobros"."movimiento_de_caja_id", "cuentas_por_cobrar"."cobros"."pago_de_venta_id") = 0 end),
	CONSTRAINT "cobros_naturaleza_de_anticipo_valida" CHECK ("cuentas_por_cobrar"."cobros"."naturaleza_de_anticipo" is null or "cuentas_por_cobrar"."cobros"."naturaleza_de_anticipo" in ('bien', 'servicio')),
	CONSTRAINT "cobros_dte_de_anticipo_completo" CHECK (num_nulls("cuentas_por_cobrar"."cobros"."autorizacion_fel_de_anticipo", "cuentas_por_cobrar"."cobros"."serie_de_anticipo", "cuentas_por_cobrar"."cobros"."numero_de_anticipo") in (0, 3)),
	CONSTRAINT "cobros_dte_de_anticipo_solo_de_servicio" CHECK ("cuentas_por_cobrar"."cobros"."autorizacion_fel_de_anticipo" is null or "cuentas_por_cobrar"."cobros"."naturaleza_de_anticipo" = 'servicio'),
	CONSTRAINT "cobros_fecha_pactada_en_servicio" CHECK ("cuentas_por_cobrar"."cobros"."naturaleza_de_anticipo" is distinct from 'servicio' or "cuentas_por_cobrar"."cobros"."fecha_pactada_de_prestacion" is not null),
	CONSTRAINT "cobros_referencia_de_contrato_larga" CHECK ("cuentas_por_cobrar"."cobros"."referencia_de_contrato" is null or char_length(btrim("cuentas_por_cobrar"."cobros"."referencia_de_contrato")) between 1 and 100),
	CONSTRAINT "cobros_serie_de_anticipo_larga" CHECK ("cuentas_por_cobrar"."cobros"."serie_de_anticipo" is null or char_length(btrim("cuentas_por_cobrar"."cobros"."serie_de_anticipo")) between 1 and 30),
	CONSTRAINT "cobros_numero_de_anticipo_largo" CHECK ("cuentas_por_cobrar"."cobros"."numero_de_anticipo" is null or char_length(btrim("cuentas_por_cobrar"."cobros"."numero_de_anticipo")) between 1 and 30)
);
--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."cobros" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cuentas_por_cobrar"."condiciones_de_cliente" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cuenta_id" uuid DEFAULT nullif(current_setting('app.cuenta_id', true), '')::uuid NOT NULL,
	"cliente_id" uuid NOT NULL,
	"es_trabajador" boolean DEFAULT false NOT NULL,
	"autorizacion_de_descuento_archivo_id" uuid,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "condiciones_de_cliente_unico" UNIQUE("cliente_id")
);
--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."condiciones_de_cliente" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cuentas_por_cobrar"."condiciones_de_credito" (
	"empresa_id" uuid NOT NULL,
	"cliente_id" uuid NOT NULL,
	"cuenta_id" uuid DEFAULT nullif(current_setting('app.cuenta_id', true), '')::uuid NOT NULL,
	"dias_de_credito" smallint,
	"limite_de_credito" numeric(14, 2),
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "condiciones_de_credito_pk" PRIMARY KEY("empresa_id","cliente_id"),
	CONSTRAINT "condiciones_de_credito_dias_rango" CHECK ("cuentas_por_cobrar"."condiciones_de_credito"."dias_de_credito" is null or "cuentas_por_cobrar"."condiciones_de_credito"."dias_de_credito" between 0 and 365),
	CONSTRAINT "condiciones_de_credito_limite_positivo" CHECK ("cuentas_por_cobrar"."condiciones_de_credito"."limite_de_credito" is null or "cuentas_por_cobrar"."condiciones_de_credito"."limite_de_credito" > 0)
);
--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."condiciones_de_credito" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cuentas_por_cobrar"."cruces_de_saldo" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"numero" integer NOT NULL,
	"anio_de_numero" integer NOT NULL,
	"cliente_id" uuid NOT NULL,
	"cobro_id" uuid NOT NULL,
	"cargo_id" uuid NOT NULL,
	"monto" numeric(14, 2) NOT NULL,
	"fecha" date NOT NULL,
	"motivo" text NOT NULL,
	"estado" text DEFAULT 'vigente' NOT NULL,
	"anulado_en" timestamp with time zone,
	"anulado_por" uuid,
	"motivo_de_anulacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "cruces_de_saldo_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "cruces_de_saldo_numero_unico" UNIQUE("empresa_id","anio_de_numero","numero"),
	CONSTRAINT "cruces_de_saldo_monto_positivo" CHECK ("cuentas_por_cobrar"."cruces_de_saldo"."monto" > 0),
	CONSTRAINT "cruces_de_saldo_numero_positivo" CHECK ("cuentas_por_cobrar"."cruces_de_saldo"."numero" > 0 and "cuentas_por_cobrar"."cruces_de_saldo"."anio_de_numero" >= 0),
	CONSTRAINT "cruces_de_saldo_estado_valido" CHECK ("cuentas_por_cobrar"."cruces_de_saldo"."estado" in ('vigente', 'anulado')),
	CONSTRAINT "cruces_de_saldo_motivo_largo" CHECK (char_length(btrim("cuentas_por_cobrar"."cruces_de_saldo"."motivo")) between 1 and 300),
	CONSTRAINT "cruces_de_saldo_anulacion_completa" CHECK (("cuentas_por_cobrar"."cruces_de_saldo"."estado" = 'anulado') = (num_nonnulls("cuentas_por_cobrar"."cruces_de_saldo"."anulado_en", "cuentas_por_cobrar"."cruces_de_saldo"."anulado_por", "cuentas_por_cobrar"."cruces_de_saldo"."motivo_de_anulacion") = 3)),
	CONSTRAINT "cruces_de_saldo_motivo_de_anulacion_largo" CHECK ("cuentas_por_cobrar"."cruces_de_saldo"."motivo_de_anulacion" is null or char_length(btrim("cuentas_por_cobrar"."cruces_de_saldo"."motivo_de_anulacion")) between 1 and 300)
);
--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."cruces_de_saldo" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cuentas_por_cobrar"."devoluciones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"cuenta_id" uuid DEFAULT nullif(current_setting('app.cuenta_id', true), '')::uuid NOT NULL,
	"numero" integer NOT NULL,
	"anio_de_numero" integer NOT NULL,
	"cliente_id" uuid NOT NULL,
	"fecha" date NOT NULL,
	"monto" numeric(14, 2) NOT NULL,
	"movimiento_id" uuid,
	"motivo" text NOT NULL,
	"moneda" char(3) DEFAULT 'GTQ' NOT NULL,
	"tipo_de_cambio" numeric(16, 8) DEFAULT '1' NOT NULL,
	"estado" text DEFAULT 'vigente' NOT NULL,
	"anulado_en" timestamp with time zone,
	"anulado_por" uuid,
	"motivo_de_anulacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "devoluciones_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "devoluciones_id_cliente_unico" UNIQUE("id","empresa_id","cliente_id"),
	CONSTRAINT "devoluciones_numero_unico" UNIQUE("empresa_id","anio_de_numero","numero"),
	CONSTRAINT "devoluciones_monto_positivo" CHECK ("cuentas_por_cobrar"."devoluciones"."monto" > 0),
	CONSTRAINT "devoluciones_numero_positivo" CHECK ("cuentas_por_cobrar"."devoluciones"."numero" > 0 and "cuentas_por_cobrar"."devoluciones"."anio_de_numero" >= 0),
	CONSTRAINT "devoluciones_estado_valido" CHECK ("cuentas_por_cobrar"."devoluciones"."estado" in ('vigente', 'anulado')),
	CONSTRAINT "devoluciones_motivo_largo" CHECK (char_length(btrim("cuentas_por_cobrar"."devoluciones"."motivo")) between 1 and 300),
	CONSTRAINT "devoluciones_solo_quetzales" CHECK ("cuentas_por_cobrar"."devoluciones"."moneda" = 'GTQ' and "cuentas_por_cobrar"."devoluciones"."tipo_de_cambio" = 1),
	CONSTRAINT "devoluciones_anulacion_completa" CHECK (("cuentas_por_cobrar"."devoluciones"."estado" = 'anulado') = (num_nonnulls("cuentas_por_cobrar"."devoluciones"."anulado_en", "cuentas_por_cobrar"."devoluciones"."anulado_por", "cuentas_por_cobrar"."devoluciones"."motivo_de_anulacion") = 3)),
	CONSTRAINT "devoluciones_motivo_de_anulacion_largo" CHECK ("cuentas_por_cobrar"."devoluciones"."motivo_de_anulacion" is null or char_length(btrim("cuentas_por_cobrar"."devoluciones"."motivo_de_anulacion")) between 1 and 300)
);
--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."devoluciones" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cuentas_por_cobrar"."devoluciones_de_saldo" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"devolucion_id" uuid NOT NULL,
	"cliente_id" uuid NOT NULL,
	"cobro_id" uuid,
	"abono_id" uuid,
	"monto" numeric(14, 2) NOT NULL,
	"vigente" boolean DEFAULT true NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "devoluciones_de_saldo_monto_positivo" CHECK ("cuentas_por_cobrar"."devoluciones_de_saldo"."monto" > 0),
	CONSTRAINT "devoluciones_de_saldo_un_origen" CHECK (num_nonnulls("cuentas_por_cobrar"."devoluciones_de_saldo"."cobro_id", "cuentas_por_cobrar"."devoluciones_de_saldo"."abono_id") = 1)
);
--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."devoluciones_de_saldo" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cuentas_por_cobrar"."documentos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"cuenta_id" uuid DEFAULT nullif(current_setting('app.cuenta_id', true), '')::uuid NOT NULL,
	"origen" text NOT NULL,
	"documento_id" uuid,
	"destino" text DEFAULT 'cuentas-por-cobrar' NOT NULL,
	"venta_id" uuid,
	"clase" text NOT NULL,
	"tipo" text NOT NULL,
	"cliente_id" uuid NOT NULL,
	"serie" text,
	"numero" text NOT NULL,
	"documento_afectado_id" uuid,
	"fecha_emision" date NOT NULL,
	"vencimiento" date,
	"total" numeric(14, 2) NOT NULL,
	"saldo_al_inicio" numeric(14, 2),
	"referencia" text,
	"contrasena_del_cliente" text,
	"fecha_de_contrasena" date,
	"fecha_probable_de_pago" date,
	"moneda" char(3) DEFAULT 'GTQ' NOT NULL,
	"tipo_de_cambio" numeric(16, 8) DEFAULT '1' NOT NULL,
	"estado" text DEFAULT 'vigente' NOT NULL,
	"sustituido_por_id" uuid,
	"sustituido_el" date,
	"anulado_en" timestamp with time zone,
	"anulado_por" uuid,
	"motivo_de_anulacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "documentos_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "documentos_id_cliente_unico" UNIQUE("id","empresa_id","cliente_id"),
	CONSTRAINT "documentos_documento_unico" UNIQUE("documento_id"),
	CONSTRAINT "documentos_origen_valido" CHECK ("cuentas_por_cobrar"."documentos"."origen" in ('libro_de_ventas', 'saldo_inicial', 'venta_de_control', 'sin_auxiliar')),
	CONSTRAINT "documentos_libro_segun_origen" CHECK (("cuentas_por_cobrar"."documentos"."origen" = 'libro_de_ventas') = ("cuentas_por_cobrar"."documentos"."documento_id" is not null)),
	CONSTRAINT "documentos_venta_segun_origen" CHECK (("cuentas_por_cobrar"."documentos"."origen" = 'venta_de_control') = ("cuentas_por_cobrar"."documentos"."venta_id" is not null)),
	CONSTRAINT "documentos_destino_de_cartera" CHECK ("cuentas_por_cobrar"."documentos"."destino" = 'cuentas-por-cobrar'),
	CONSTRAINT "documentos_tipo_de_saldo_inicial" CHECK ("cuentas_por_cobrar"."documentos"."origen" <> 'saldo_inicial' or "cuentas_por_cobrar"."documentos"."tipo" in ('factura', 'factura_cambiaria', 'nota_de_debito', 'nota_de_credito', 'nota_de_abono', 'otro_cargo')),
	CONSTRAINT "documentos_tipo_de_venta_de_control" CHECK (("cuentas_por_cobrar"."documentos"."origen" = 'venta_de_control') = ("cuentas_por_cobrar"."documentos"."tipo" = 'comprobante_interno')),
	CONSTRAINT "documentos_clase_valida" CHECK ("cuentas_por_cobrar"."documentos"."clase" in ('cargo', 'abono')),
	CONSTRAINT "documentos_total_positivo" CHECK ("cuentas_por_cobrar"."documentos"."total" > 0),
	CONSTRAINT "documentos_vencimiento_solo_en_cargos" CHECK (("cuentas_por_cobrar"."documentos"."clase" = 'cargo') = ("cuentas_por_cobrar"."documentos"."vencimiento" is not null)),
	CONSTRAINT "documentos_vencimiento_posterior" CHECK ("cuentas_por_cobrar"."documentos"."vencimiento" is null or "cuentas_por_cobrar"."documentos"."vencimiento" >= "cuentas_por_cobrar"."documentos"."fecha_emision"),
	CONSTRAINT "documentos_saldo_al_inicio_valido" CHECK ("cuentas_por_cobrar"."documentos"."saldo_al_inicio" is null or ("cuentas_por_cobrar"."documentos"."origen" = 'saldo_inicial' and "cuentas_por_cobrar"."documentos"."saldo_al_inicio" > 0 and "cuentas_por_cobrar"."documentos"."saldo_al_inicio" <= "cuentas_por_cobrar"."documentos"."total")),
	CONSTRAINT "documentos_referencia_solo_en_saldo_inicial" CHECK ("cuentas_por_cobrar"."documentos"."referencia" is null or "cuentas_por_cobrar"."documentos"."origen" = 'saldo_inicial'),
	CONSTRAINT "documentos_referencia_larga" CHECK ("cuentas_por_cobrar"."documentos"."referencia" is null or char_length(btrim("cuentas_por_cobrar"."documentos"."referencia")) between 1 and 100),
	CONSTRAINT "documentos_serie_larga" CHECK ("cuentas_por_cobrar"."documentos"."serie" is null or char_length(btrim("cuentas_por_cobrar"."documentos"."serie")) between 1 and 30),
	CONSTRAINT "documentos_numero_largo" CHECK (char_length(btrim("cuentas_por_cobrar"."documentos"."numero")) between 1 and 30),
	CONSTRAINT "documentos_solo_quetzales" CHECK ("cuentas_por_cobrar"."documentos"."moneda" = 'GTQ' and "cuentas_por_cobrar"."documentos"."tipo_de_cambio" = 1),
	CONSTRAINT "documentos_contrasena_con_fecha" CHECK (("cuentas_por_cobrar"."documentos"."contrasena_del_cliente" is null) = ("cuentas_por_cobrar"."documentos"."fecha_de_contrasena" is null)),
	CONSTRAINT "documentos_contrasena_solo_en_cargos" CHECK ("cuentas_por_cobrar"."documentos"."clase" = 'cargo' or num_nonnulls("cuentas_por_cobrar"."documentos"."contrasena_del_cliente", "cuentas_por_cobrar"."documentos"."fecha_probable_de_pago") = 0),
	CONSTRAINT "documentos_contrasena_larga" CHECK ("cuentas_por_cobrar"."documentos"."contrasena_del_cliente" is null or char_length(btrim("cuentas_por_cobrar"."documentos"."contrasena_del_cliente")) between 1 and 60),
	CONSTRAINT "documentos_estado_valido" CHECK ("cuentas_por_cobrar"."documentos"."estado" in ('vigente', 'anulado', 'sustituido')),
	CONSTRAINT "documentos_sustitucion_completa" CHECK (("cuentas_por_cobrar"."documentos"."estado" = 'sustituido') = (num_nonnulls("cuentas_por_cobrar"."documentos"."sustituido_por_id", "cuentas_por_cobrar"."documentos"."sustituido_el") = 2)
      and num_nonnulls("cuentas_por_cobrar"."documentos"."sustituido_por_id", "cuentas_por_cobrar"."documentos"."sustituido_el") in (0, 2)),
	CONSTRAINT "documentos_anulacion_completa" CHECK (("cuentas_por_cobrar"."documentos"."estado" = 'anulado') = (num_nonnulls("cuentas_por_cobrar"."documentos"."anulado_en", "cuentas_por_cobrar"."documentos"."anulado_por", "cuentas_por_cobrar"."documentos"."motivo_de_anulacion") = 3)),
	CONSTRAINT "documentos_motivo_de_anulacion_largo" CHECK ("cuentas_por_cobrar"."documentos"."motivo_de_anulacion" is null or char_length(btrim("cuentas_por_cobrar"."documentos"."motivo_de_anulacion")) between 1 and 300)
);
--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."documentos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cuentas_por_cobrar"."retenciones_aplicadas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"cobro_id" uuid NOT NULL,
	"cargo_id" uuid NOT NULL,
	"cliente_id" uuid NOT NULL,
	"retencion_recibida_id" uuid NOT NULL,
	"monto" numeric(14, 2) NOT NULL,
	"vigente" boolean DEFAULT true NOT NULL,
	"moneda" char(3) DEFAULT 'GTQ' NOT NULL,
	"tipo_de_cambio" numeric(16, 8) DEFAULT '1' NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "retenciones_aplicadas_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "retenciones_aplicadas_monto_positivo" CHECK ("cuentas_por_cobrar"."retenciones_aplicadas"."monto" > 0),
	CONSTRAINT "retenciones_aplicadas_solo_quetzales" CHECK ("cuentas_por_cobrar"."retenciones_aplicadas"."moneda" = 'GTQ' and "cuentas_por_cobrar"."retenciones_aplicadas"."tipo_de_cambio" = 1)
);
--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."retenciones_aplicadas" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cuentas_por_cobrar"."retenciones_de_venta" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"venta_id" uuid NOT NULL,
	"caja_id" uuid NOT NULL,
	"clase_de_caja" text NOT NULL,
	"retencion_recibida_id" uuid NOT NULL,
	"monto" numeric(14, 2) NOT NULL,
	"vigente" boolean DEFAULT true NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "retenciones_de_venta_monto_positivo" CHECK ("cuentas_por_cobrar"."retenciones_de_venta"."monto" > 0)
);
--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."retenciones_de_venta" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."ajustes_de_saldo" ADD CONSTRAINT "ajustes_de_saldo_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."ajustes_de_saldo" ADD CONSTRAINT "ajustes_de_saldo_moneda_monedas_codigo_fk" FOREIGN KEY ("moneda") REFERENCES "core"."monedas"("codigo") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."ajustes_de_saldo" ADD CONSTRAINT "ajustes_de_saldo_documento_fk" FOREIGN KEY ("documento_id","empresa_id","cliente_id") REFERENCES "cuentas_por_cobrar"."documentos"("id","empresa_id","cliente_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."ajustes_de_saldo" ADD CONSTRAINT "ajustes_de_saldo_cobro_fk" FOREIGN KEY ("cobro_id","empresa_id","cliente_id") REFERENCES "cuentas_por_cobrar"."cobros"("id","empresa_id","cliente_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."ajustes_de_saldo" ADD CONSTRAINT "ajustes_de_saldo_trasladado_de_fk" FOREIGN KEY ("trasladado_de_id","empresa_id") REFERENCES "cuentas_por_cobrar"."ajustes_de_saldo"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."aplicaciones_de_abonos" ADD CONSTRAINT "aplicaciones_de_abonos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."aplicaciones_de_abonos" ADD CONSTRAINT "aplicaciones_de_abonos_moneda_monedas_codigo_fk" FOREIGN KEY ("moneda") REFERENCES "core"."monedas"("codigo") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."aplicaciones_de_abonos" ADD CONSTRAINT "aplicaciones_de_abonos_abono_fk" FOREIGN KEY ("abono_id","empresa_id","cliente_id") REFERENCES "cuentas_por_cobrar"."documentos"("id","empresa_id","cliente_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."aplicaciones_de_abonos" ADD CONSTRAINT "aplicaciones_de_abonos_cargo_fk" FOREIGN KEY ("cargo_id","empresa_id","cliente_id") REFERENCES "cuentas_por_cobrar"."documentos"("id","empresa_id","cliente_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."aplicaciones_de_abonos" ADD CONSTRAINT "aplicaciones_de_abonos_trasladada_de_fk" FOREIGN KEY ("trasladada_de_id","empresa_id") REFERENCES "cuentas_por_cobrar"."aplicaciones_de_abonos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."aplicaciones_de_cobros" ADD CONSTRAINT "aplicaciones_de_cobros_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."aplicaciones_de_cobros" ADD CONSTRAINT "aplicaciones_de_cobros_moneda_monedas_codigo_fk" FOREIGN KEY ("moneda") REFERENCES "core"."monedas"("codigo") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."aplicaciones_de_cobros" ADD CONSTRAINT "aplicaciones_de_cobros_cobro_fk" FOREIGN KEY ("cobro_id","empresa_id","cliente_id") REFERENCES "cuentas_por_cobrar"."cobros"("id","empresa_id","cliente_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."aplicaciones_de_cobros" ADD CONSTRAINT "aplicaciones_de_cobros_cargo_fk" FOREIGN KEY ("cargo_id","empresa_id","cliente_id") REFERENCES "cuentas_por_cobrar"."documentos"("id","empresa_id","cliente_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."aplicaciones_de_cobros" ADD CONSTRAINT "aplicaciones_de_cobros_trasladada_de_fk" FOREIGN KEY ("trasladada_de_id","empresa_id") REFERENCES "cuentas_por_cobrar"."aplicaciones_de_cobros"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."aplicaciones_de_cobros" ADD CONSTRAINT "aplicaciones_de_cobros_cruce_fk" FOREIGN KEY ("cruce_id","empresa_id") REFERENCES "cuentas_por_cobrar"."cruces_de_saldo"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."castigos" ADD CONSTRAINT "castigos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."castigos" ADD CONSTRAINT "castigos_cargo_fk" FOREIGN KEY ("cargo_id","empresa_id","cliente_id") REFERENCES "cuentas_por_cobrar"."documentos"("id","empresa_id","cliente_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."castigos" ADD CONSTRAINT "castigos_archivo_fk" FOREIGN KEY ("archivo_id","empresa_id") REFERENCES "core"."archivos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."recuperaciones" ADD CONSTRAINT "recuperaciones_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."recuperaciones" ADD CONSTRAINT "recuperaciones_castigo_fk" FOREIGN KEY ("castigo_id","empresa_id") REFERENCES "cuentas_por_cobrar"."castigos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."cobros" ADD CONSTRAINT "cobros_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."cobros" ADD CONSTRAINT "cobros_moneda_monedas_codigo_fk" FOREIGN KEY ("moneda") REFERENCES "core"."monedas"("codigo") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."cobros" ADD CONSTRAINT "cobros_cuenta_fk" FOREIGN KEY ("empresa_id","cuenta_id") REFERENCES "core"."empresas"("id","cuenta_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."cobros" ADD CONSTRAINT "cobros_cliente_fk" FOREIGN KEY ("cliente_id","cuenta_id") REFERENCES "terceros"."clientes"("id","cuenta_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."cobros" ADD CONSTRAINT "cobros_numeracion_fk" FOREIGN KEY ("numeracion_id","empresa_id","documento_de_recibo") REFERENCES "cuentas_por_cobrar"."numeraciones_de_control"("id","empresa_id","documento") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."cobros" ADD CONSTRAINT "cobros_movimiento_de_caja_fk" FOREIGN KEY ("movimiento_de_caja_id","caja_id","empresa_id","tipo_de_movimiento_de_caja") REFERENCES "cuentas_por_cobrar"."movimientos_de_caja"("id","caja_id","empresa_id","tipo") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."cobros" ADD CONSTRAINT "cobros_pago_de_venta_fk" FOREIGN KEY ("pago_de_venta_id","caja_id","empresa_id") REFERENCES "cuentas_por_cobrar"."pagos_de_venta"("id","caja_id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."cobros" ADD CONSTRAINT "cobros_movimiento_fk" FOREIGN KEY ("movimiento_id","empresa_id") REFERENCES "bancos"."movimientos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."cobros" ADD CONSTRAINT "cobros_movimiento_de_rechazo_fk" FOREIGN KEY ("movimiento_de_rechazo_id","empresa_id") REFERENCES "bancos"."movimientos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."condiciones_de_cliente" ADD CONSTRAINT "condiciones_de_cliente_cuenta_id_cuentas_id_fk" FOREIGN KEY ("cuenta_id") REFERENCES "core"."cuentas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."condiciones_de_cliente" ADD CONSTRAINT "condiciones_de_cliente_autorizacion_de_descuento_archivo_id_archivos_id_fk" FOREIGN KEY ("autorizacion_de_descuento_archivo_id") REFERENCES "core"."archivos"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."condiciones_de_cliente" ADD CONSTRAINT "condiciones_de_cliente_cliente_fk" FOREIGN KEY ("cliente_id","cuenta_id") REFERENCES "terceros"."clientes"("id","cuenta_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."condiciones_de_credito" ADD CONSTRAINT "condiciones_de_credito_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."condiciones_de_credito" ADD CONSTRAINT "condiciones_de_credito_cuenta_fk" FOREIGN KEY ("empresa_id","cuenta_id") REFERENCES "core"."empresas"("id","cuenta_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."condiciones_de_credito" ADD CONSTRAINT "condiciones_de_credito_cliente_fk" FOREIGN KEY ("cliente_id","cuenta_id") REFERENCES "terceros"."clientes"("id","cuenta_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."cruces_de_saldo" ADD CONSTRAINT "cruces_de_saldo_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."cruces_de_saldo" ADD CONSTRAINT "cruces_de_saldo_cobro_fk" FOREIGN KEY ("cobro_id","empresa_id","cliente_id") REFERENCES "cuentas_por_cobrar"."cobros"("id","empresa_id","cliente_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."cruces_de_saldo" ADD CONSTRAINT "cruces_de_saldo_cargo_fk" FOREIGN KEY ("cargo_id","empresa_id","cliente_id") REFERENCES "cuentas_por_cobrar"."documentos"("id","empresa_id","cliente_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."devoluciones" ADD CONSTRAINT "devoluciones_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."devoluciones" ADD CONSTRAINT "devoluciones_moneda_monedas_codigo_fk" FOREIGN KEY ("moneda") REFERENCES "core"."monedas"("codigo") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."devoluciones" ADD CONSTRAINT "devoluciones_cuenta_fk" FOREIGN KEY ("empresa_id","cuenta_id") REFERENCES "core"."empresas"("id","cuenta_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."devoluciones" ADD CONSTRAINT "devoluciones_cliente_fk" FOREIGN KEY ("cliente_id","cuenta_id") REFERENCES "terceros"."clientes"("id","cuenta_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."devoluciones" ADD CONSTRAINT "devoluciones_movimiento_fk" FOREIGN KEY ("movimiento_id","empresa_id") REFERENCES "bancos"."movimientos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."devoluciones_de_saldo" ADD CONSTRAINT "devoluciones_de_saldo_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."devoluciones_de_saldo" ADD CONSTRAINT "devoluciones_de_saldo_devolucion_fk" FOREIGN KEY ("devolucion_id","empresa_id","cliente_id") REFERENCES "cuentas_por_cobrar"."devoluciones"("id","empresa_id","cliente_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."devoluciones_de_saldo" ADD CONSTRAINT "devoluciones_de_saldo_cobro_fk" FOREIGN KEY ("cobro_id","empresa_id","cliente_id") REFERENCES "cuentas_por_cobrar"."cobros"("id","empresa_id","cliente_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."devoluciones_de_saldo" ADD CONSTRAINT "devoluciones_de_saldo_abono_fk" FOREIGN KEY ("abono_id","empresa_id","cliente_id") REFERENCES "cuentas_por_cobrar"."documentos"("id","empresa_id","cliente_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."documentos" ADD CONSTRAINT "documentos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."documentos" ADD CONSTRAINT "documentos_moneda_monedas_codigo_fk" FOREIGN KEY ("moneda") REFERENCES "core"."monedas"("codigo") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."documentos" ADD CONSTRAINT "documentos_cuenta_fk" FOREIGN KEY ("empresa_id","cuenta_id") REFERENCES "core"."empresas"("id","cuenta_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."documentos" ADD CONSTRAINT "documentos_cliente_fk" FOREIGN KEY ("cliente_id","cuenta_id") REFERENCES "terceros"."clientes"("id","cuenta_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."documentos" ADD CONSTRAINT "documentos_libro_fk" FOREIGN KEY ("documento_id","empresa_id","destino") REFERENCES "libro_de_ventas"."documentos"("id","empresa_id","destino") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."documentos" ADD CONSTRAINT "documentos_venta_fk" FOREIGN KEY ("venta_id","empresa_id","cliente_id") REFERENCES "cuentas_por_cobrar"."ventas"("id","empresa_id","cliente_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."documentos" ADD CONSTRAINT "documentos_afectado_fk" FOREIGN KEY ("documento_afectado_id","empresa_id","cliente_id") REFERENCES "cuentas_por_cobrar"."documentos"("id","empresa_id","cliente_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."documentos" ADD CONSTRAINT "documentos_sustituido_por_fk" FOREIGN KEY ("sustituido_por_id","empresa_id","cliente_id") REFERENCES "cuentas_por_cobrar"."documentos"("id","empresa_id","cliente_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."retenciones_aplicadas" ADD CONSTRAINT "retenciones_aplicadas_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."retenciones_aplicadas" ADD CONSTRAINT "retenciones_aplicadas_moneda_monedas_codigo_fk" FOREIGN KEY ("moneda") REFERENCES "core"."monedas"("codigo") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."retenciones_aplicadas" ADD CONSTRAINT "retenciones_aplicadas_cobro_fk" FOREIGN KEY ("cobro_id","empresa_id","cliente_id") REFERENCES "cuentas_por_cobrar"."cobros"("id","empresa_id","cliente_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."retenciones_aplicadas" ADD CONSTRAINT "retenciones_aplicadas_cargo_fk" FOREIGN KEY ("cargo_id","empresa_id","cliente_id") REFERENCES "cuentas_por_cobrar"."documentos"("id","empresa_id","cliente_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."retenciones_de_venta" ADD CONSTRAINT "retenciones_de_venta_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."retenciones_de_venta" ADD CONSTRAINT "retenciones_de_venta_venta_fk" FOREIGN KEY ("venta_id","caja_id","empresa_id") REFERENCES "cuentas_por_cobrar"."ventas"("id","caja_id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."retenciones_de_venta" ADD CONSTRAINT "retenciones_de_venta_caja_fk" FOREIGN KEY ("caja_id","empresa_id","clase_de_caja") REFERENCES "cuentas_por_cobrar"."cajas"("id","empresa_id","clase") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ajustes_de_saldo_documento_idx" ON "cuentas_por_cobrar"."ajustes_de_saldo" USING btree ("documento_id");--> statement-breakpoint
CREATE INDEX "ajustes_de_saldo_fecha_idx" ON "cuentas_por_cobrar"."ajustes_de_saldo" USING btree ("empresa_id","fecha");--> statement-breakpoint
CREATE INDEX "ajustes_de_saldo_cobro_idx" ON "cuentas_por_cobrar"."ajustes_de_saldo" USING btree ("cobro_id") WHERE "cuentas_por_cobrar"."ajustes_de_saldo"."cobro_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "aplicaciones_de_abonos_vigente_unico" ON "cuentas_por_cobrar"."aplicaciones_de_abonos" USING btree ("abono_id","cargo_id") WHERE "cuentas_por_cobrar"."aplicaciones_de_abonos"."vigente";--> statement-breakpoint
CREATE INDEX "aplicaciones_de_abonos_cargo_idx" ON "cuentas_por_cobrar"."aplicaciones_de_abonos" USING btree ("cargo_id") WHERE "cuentas_por_cobrar"."aplicaciones_de_abonos"."vigente";--> statement-breakpoint
CREATE INDEX "aplicaciones_de_abonos_abono_idx" ON "cuentas_por_cobrar"."aplicaciones_de_abonos" USING btree ("abono_id");--> statement-breakpoint
CREATE INDEX "aplicaciones_de_abonos_trasladada_idx" ON "cuentas_por_cobrar"."aplicaciones_de_abonos" USING btree ("trasladada_de_id") WHERE "cuentas_por_cobrar"."aplicaciones_de_abonos"."trasladada_de_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "aplicaciones_de_cobros_vigente_unico" ON "cuentas_por_cobrar"."aplicaciones_de_cobros" USING btree ("cobro_id","cargo_id") WHERE "cuentas_por_cobrar"."aplicaciones_de_cobros"."vigente";--> statement-breakpoint
CREATE INDEX "aplicaciones_de_cobros_cargo_idx" ON "cuentas_por_cobrar"."aplicaciones_de_cobros" USING btree ("cargo_id") WHERE "cuentas_por_cobrar"."aplicaciones_de_cobros"."vigente";--> statement-breakpoint
CREATE INDEX "aplicaciones_de_cobros_cobro_idx" ON "cuentas_por_cobrar"."aplicaciones_de_cobros" USING btree ("cobro_id");--> statement-breakpoint
CREATE INDEX "aplicaciones_de_cobros_cruce_idx" ON "cuentas_por_cobrar"."aplicaciones_de_cobros" USING btree ("cruce_id") WHERE "cuentas_por_cobrar"."aplicaciones_de_cobros"."cruce_id" is not null;--> statement-breakpoint
CREATE INDEX "aplicaciones_de_cobros_trasladada_idx" ON "cuentas_por_cobrar"."aplicaciones_de_cobros" USING btree ("trasladada_de_id") WHERE "cuentas_por_cobrar"."aplicaciones_de_cobros"."trasladada_de_id" is not null;--> statement-breakpoint
CREATE INDEX "castigos_fecha_idx" ON "cuentas_por_cobrar"."castigos" USING btree ("empresa_id","fecha");--> statement-breakpoint
CREATE INDEX "castigos_cargo_idx" ON "cuentas_por_cobrar"."castigos" USING btree ("cargo_id");--> statement-breakpoint
CREATE INDEX "castigos_archivo_idx" ON "cuentas_por_cobrar"."castigos" USING btree ("archivo_id") WHERE "cuentas_por_cobrar"."castigos"."archivo_id" is not null;--> statement-breakpoint
CREATE INDEX "recuperaciones_castigo_idx" ON "cuentas_por_cobrar"."recuperaciones" USING btree ("castigo_id");--> statement-breakpoint
CREATE INDEX "recuperaciones_fecha_idx" ON "cuentas_por_cobrar"."recuperaciones" USING btree ("empresa_id","fecha");--> statement-breakpoint
CREATE UNIQUE INDEX "cobros_numero_con_numeracion_unico" ON "cuentas_por_cobrar"."cobros" USING btree ("empresa_id","numeracion_id","anio_de_numero","numero") WHERE "cuentas_por_cobrar"."cobros"."numeracion_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "cobros_numero_sin_numeracion_unico" ON "cuentas_por_cobrar"."cobros" USING btree ("empresa_id","anio_de_numero","numero") WHERE "cuentas_por_cobrar"."cobros"."numeracion_id" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "cobros_deposito_unico" ON "cuentas_por_cobrar"."cobros" USING btree ("movimiento_id") WHERE "cuentas_por_cobrar"."cobros"."forma" = 'deposito';--> statement-breakpoint
CREATE UNIQUE INDEX "cobros_movimiento_de_caja_unico" ON "cuentas_por_cobrar"."cobros" USING btree ("movimiento_de_caja_id") WHERE "cuentas_por_cobrar"."cobros"."estado" in ('vigente', 'rechazado') and "cuentas_por_cobrar"."cobros"."movimiento_de_caja_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "cobros_pago_de_venta_unico" ON "cuentas_por_cobrar"."cobros" USING btree ("pago_de_venta_id") WHERE "cuentas_por_cobrar"."cobros"."estado" in ('vigente', 'rechazado') and "cuentas_por_cobrar"."cobros"."pago_de_venta_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "cobros_dte_de_anticipo_unico" ON "cuentas_por_cobrar"."cobros" USING btree ("empresa_id","autorizacion_fel_de_anticipo") WHERE "cuentas_por_cobrar"."cobros"."autorizacion_fel_de_anticipo" is not null and "cuentas_por_cobrar"."cobros"."estado" in ('vigente', 'rechazado');--> statement-breakpoint
CREATE INDEX "cobros_cliente_fecha_idx" ON "cuentas_por_cobrar"."cobros" USING btree ("empresa_id","cliente_id","fecha");--> statement-breakpoint
CREATE INDEX "cobros_fecha_idx" ON "cuentas_por_cobrar"."cobros" USING btree ("empresa_id","fecha");--> statement-breakpoint
CREATE INDEX "cobros_movimiento_idx" ON "cuentas_por_cobrar"."cobros" USING btree ("movimiento_id") WHERE "cuentas_por_cobrar"."cobros"."movimiento_id" is not null;--> statement-breakpoint
CREATE INDEX "cobros_movimiento_de_rechazo_idx" ON "cuentas_por_cobrar"."cobros" USING btree ("movimiento_de_rechazo_id") WHERE "cuentas_por_cobrar"."cobros"."movimiento_de_rechazo_id" is not null;--> statement-breakpoint
CREATE INDEX "cobros_grupo_de_pago_idx" ON "cuentas_por_cobrar"."cobros" USING btree ("grupo_de_pago_id") WHERE "cuentas_por_cobrar"."cobros"."grupo_de_pago_id" is not null;--> statement-breakpoint
CREATE INDEX "cobros_numeracion_idx" ON "cuentas_por_cobrar"."cobros" USING btree ("numeracion_id") WHERE "cuentas_por_cobrar"."cobros"."numeracion_id" is not null;--> statement-breakpoint
CREATE INDEX "cobros_prestacion_pactada_idx" ON "cuentas_por_cobrar"."cobros" USING btree ("empresa_id","fecha_pactada_de_prestacion") WHERE "cuentas_por_cobrar"."cobros"."naturaleza_de_anticipo" = 'servicio';--> statement-breakpoint
CREATE INDEX "condiciones_de_credito_cuenta_cliente_idx" ON "cuentas_por_cobrar"."condiciones_de_credito" USING btree ("cuenta_id","cliente_id");--> statement-breakpoint
CREATE INDEX "cruces_de_saldo_cobro_idx" ON "cuentas_por_cobrar"."cruces_de_saldo" USING btree ("cobro_id");--> statement-breakpoint
CREATE INDEX "cruces_de_saldo_cargo_idx" ON "cuentas_por_cobrar"."cruces_de_saldo" USING btree ("cargo_id");--> statement-breakpoint
CREATE INDEX "devoluciones_cliente_idx" ON "cuentas_por_cobrar"."devoluciones" USING btree ("empresa_id","cliente_id","fecha");--> statement-breakpoint
CREATE INDEX "devoluciones_movimiento_idx" ON "cuentas_por_cobrar"."devoluciones" USING btree ("movimiento_id") WHERE "cuentas_por_cobrar"."devoluciones"."movimiento_id" is not null;--> statement-breakpoint
CREATE INDEX "devoluciones_de_saldo_devolucion_idx" ON "cuentas_por_cobrar"."devoluciones_de_saldo" USING btree ("devolucion_id");--> statement-breakpoint
CREATE INDEX "devoluciones_de_saldo_cobro_idx" ON "cuentas_por_cobrar"."devoluciones_de_saldo" USING btree ("cobro_id") WHERE "cuentas_por_cobrar"."devoluciones_de_saldo"."cobro_id" is not null;--> statement-breakpoint
CREATE INDEX "devoluciones_de_saldo_abono_idx" ON "cuentas_por_cobrar"."devoluciones_de_saldo" USING btree ("abono_id") WHERE "cuentas_por_cobrar"."devoluciones_de_saldo"."abono_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "documentos_venta_vigente_unico" ON "cuentas_por_cobrar"."documentos" USING btree ("empresa_id","venta_id") WHERE "cuentas_por_cobrar"."documentos"."estado" = 'vigente' and "cuentas_por_cobrar"."documentos"."venta_id" is not null;--> statement-breakpoint
CREATE INDEX "documentos_cliente_idx" ON "cuentas_por_cobrar"."documentos" USING btree ("empresa_id","cliente_id");--> statement-breakpoint
CREATE INDEX "documentos_origen_idx" ON "cuentas_por_cobrar"."documentos" USING btree ("empresa_id","origen");--> statement-breakpoint
CREATE INDEX "documentos_vencimiento_idx" ON "cuentas_por_cobrar"."documentos" USING btree ("empresa_id","vencimiento") WHERE "cuentas_por_cobrar"."documentos"."estado" = 'vigente' and "cuentas_por_cobrar"."documentos"."clase" = 'cargo';--> statement-breakpoint
CREATE INDEX "documentos_afectado_idx" ON "cuentas_por_cobrar"."documentos" USING btree ("documento_afectado_id") WHERE "cuentas_por_cobrar"."documentos"."documento_afectado_id" is not null;--> statement-breakpoint
CREATE INDEX "documentos_sustituido_idx" ON "cuentas_por_cobrar"."documentos" USING btree ("sustituido_por_id") WHERE "cuentas_por_cobrar"."documentos"."sustituido_por_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "retenciones_aplicadas_retencion_unica" ON "cuentas_por_cobrar"."retenciones_aplicadas" USING btree ("retencion_recibida_id") WHERE "cuentas_por_cobrar"."retenciones_aplicadas"."vigente";--> statement-breakpoint
CREATE INDEX "retenciones_aplicadas_cargo_idx" ON "cuentas_por_cobrar"."retenciones_aplicadas" USING btree ("cargo_id") WHERE "cuentas_por_cobrar"."retenciones_aplicadas"."vigente";--> statement-breakpoint
CREATE INDEX "retenciones_aplicadas_cobro_idx" ON "cuentas_por_cobrar"."retenciones_aplicadas" USING btree ("cobro_id");--> statement-breakpoint
CREATE UNIQUE INDEX "retenciones_de_venta_retencion_unica" ON "cuentas_por_cobrar"."retenciones_de_venta" USING btree ("retencion_recibida_id") WHERE "cuentas_por_cobrar"."retenciones_de_venta"."vigente";--> statement-breakpoint
CREATE INDEX "retenciones_de_venta_venta_idx" ON "cuentas_por_cobrar"."retenciones_de_venta" USING btree ("venta_id");--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."ventas" ADD CONSTRAINT "ventas_cargo_fk" FOREIGN KEY ("cargo_id","empresa_id","cliente_id") REFERENCES "cuentas_por_cobrar"."documentos"("id","empresa_id","cliente_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."ventas" ADD CONSTRAINT "ventas_cargo_con_cliente" CHECK ("cuentas_por_cobrar"."ventas"."cargo_id" is null or "cuentas_por_cobrar"."ventas"."cliente_id" is not null);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cuentas_por_cobrar"."ajustes_de_saldo" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cuentas_por_cobrar"."aplicaciones_de_abonos" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cuentas_por_cobrar"."aplicaciones_de_cobros" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cuentas_por_cobrar"."castigos" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cuentas_por_cobrar"."recuperaciones" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cuentas_por_cobrar"."cobros" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_cuenta" ON "cuentas_por_cobrar"."condiciones_de_cliente" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (cuenta_id = nullif(current_setting('app.cuenta_id', true), '')::uuid) WITH CHECK (cuenta_id = nullif(current_setting('app.cuenta_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cuentas_por_cobrar"."condiciones_de_credito" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cuentas_por_cobrar"."cruces_de_saldo" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cuentas_por_cobrar"."devoluciones" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cuentas_por_cobrar"."devoluciones_de_saldo" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cuentas_por_cobrar"."documentos" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cuentas_por_cobrar"."retenciones_aplicadas" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cuentas_por_cobrar"."retenciones_de_venta" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_cuentas_por_cobrar_cajas" ON "cuentas_por_cobrar"."retenciones_de_venta" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING (('cuentas-por-cobrar.cajas' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or caja_id in (
      select a.caja_id from cuentas_por_cobrar.accesos_a_cajas a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) or (clase_de_caja = 'directa' and creado_por = (select nullif(current_setting('app.usuario_id', true), '')::uuid))) WITH CHECK (('cuentas-por-cobrar.cajas' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or caja_id in (
      select a.caja_id from cuentas_por_cobrar.accesos_a_cajas a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) or (clase_de_caja = 'directa' and creado_por = (select nullif(current_setting('app.usuario_id', true), '')::uuid)));