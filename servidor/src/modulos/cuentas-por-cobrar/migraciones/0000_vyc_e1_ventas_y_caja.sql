-- pg_trgm es una extensión "trusted" (la misma que usan Terceros e Inventarios): basta con el rol dueño.
CREATE EXTENSION IF NOT EXISTS pg_trgm;--> statement-breakpoint
CREATE SCHEMA "cuentas_por_cobrar";
--> statement-breakpoint
CREATE TABLE "cuentas_por_cobrar"."accesos_a_cajas" (
	"empresa_id" uuid NOT NULL,
	"usuario_id" uuid NOT NULL,
	"caja_id" uuid NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "accesos_a_cajas_empresa_id_usuario_id_caja_id_pk" PRIMARY KEY("empresa_id","usuario_id","caja_id")
);
--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."accesos_a_cajas" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cuentas_por_cobrar"."autorizaciones_de_caja" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"caja_id" uuid NOT NULL,
	"accion" text NOT NULL,
	"hash_de_operacion" text NOT NULL,
	"monto" numeric(14, 2),
	"solicitada_por" uuid NOT NULL,
	"autorizada_por" uuid NOT NULL,
	"autoaprobada" boolean NOT NULL,
	"expira_en" timestamp with time zone NOT NULL,
	"usada_en" timestamp with time zone,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "autorizaciones_de_caja_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "autorizaciones_de_caja_accion_valida" CHECK ("cuentas_por_cobrar"."autorizaciones_de_caja"."accion" in ('anular_venta', 'anular_recibo', 'anular_arqueo', 'retiro', 'gasto', 'descuento', 'exceder_limite', 'devolver_otro_medio', 'aceptar_turno', 'aceptar_devolucion', 'anular_cobro_directo', 'cobro_directo_sobre_tope', 'devolver_saldo_directo', 'apagar_funcion', 'retrofechar_a_anio_cerrado')),
	CONSTRAINT "autorizaciones_de_caja_monto_no_negativo" CHECK ("cuentas_por_cobrar"."autorizaciones_de_caja"."monto" is null or "cuentas_por_cobrar"."autorizaciones_de_caja"."monto" >= 0),
	CONSTRAINT "autorizaciones_de_caja_hash_valido" CHECK ("cuentas_por_cobrar"."autorizaciones_de_caja"."hash_de_operacion" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "autorizaciones_de_caja_autoaprobada_coherente" CHECK ("cuentas_por_cobrar"."autorizaciones_de_caja"."autoaprobada" = ("cuentas_por_cobrar"."autorizaciones_de_caja"."autorizada_por" = "cuentas_por_cobrar"."autorizaciones_de_caja"."solicitada_por"))
);
--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."autorizaciones_de_caja" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cuentas_por_cobrar"."cajas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"nombre" text NOT NULL,
	"clase" text DEFAULT 'con_turno' NOT NULL,
	"localidad_id" uuid,
	"bodega_id" uuid,
	"activa" boolean DEFAULT true NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "cajas_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "cajas_id_empresa_clase_unico" UNIQUE("id","empresa_id","clase"),
	CONSTRAINT "cajas_nombre_largo" CHECK (char_length(btrim("cuentas_por_cobrar"."cajas"."nombre")) between 1 and 80),
	CONSTRAINT "cajas_clase_valida" CHECK ("cuentas_por_cobrar"."cajas"."clase" in ('con_turno', 'directa')),
	CONSTRAINT "cajas_directa_activa" CHECK ("cuentas_por_cobrar"."cajas"."clase" <> 'directa' or "cuentas_por_cobrar"."cajas"."activa")
);
--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."cajas" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cuentas_por_cobrar"."conceptos_de_caja" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"nombre" text NOT NULL,
	"tipo" text NOT NULL,
	"activo" boolean DEFAULT true NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "conceptos_de_caja_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "conceptos_de_caja_nombre_largo" CHECK (char_length(btrim("cuentas_por_cobrar"."conceptos_de_caja"."nombre")) between 1 and 80),
	CONSTRAINT "conceptos_de_caja_tipo_valido" CHECK ("cuentas_por_cobrar"."conceptos_de_caja"."tipo" in ('ingreso', 'gasto'))
);
--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."conceptos_de_caja" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cuentas_por_cobrar"."medios_de_pago" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"nombre" text NOT NULL,
	"clave_de_sistema" text,
	"es_efectivo" boolean DEFAULT false NOT NULL,
	"pide_referencia" boolean DEFAULT false NOT NULL,
	"activo" boolean DEFAULT true NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "medios_de_pago_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "medios_de_pago_nombre_largo" CHECK (char_length(btrim("cuentas_por_cobrar"."medios_de_pago"."nombre")) between 1 and 60),
	CONSTRAINT "medios_de_pago_clave_valida" CHECK ("cuentas_por_cobrar"."medios_de_pago"."clave_de_sistema" is null or "cuentas_por_cobrar"."medios_de_pago"."clave_de_sistema" in ('efectivo', 'tarjeta', 'transferencia', 'cheque'))
);
--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."medios_de_pago" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cuentas_por_cobrar"."certificaciones_fel" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"origen" text NOT NULL,
	"medio" text NOT NULL,
	"subtipo_de_importacion" text,
	"importacion_id" uuid,
	"autorizacion" uuid NOT NULL,
	"tipo_dte" text NOT NULL,
	"serie" text NOT NULL,
	"numero" text NOT NULL,
	"fecha_de_emision" date NOT NULL,
	"emitido_en" timestamp with time zone,
	"certificado_en" timestamp with time zone,
	"nit_del_emisor" text NOT NULL,
	"codigo_de_establecimiento" integer,
	"nit_del_certificador" text,
	"nombre_del_certificador" text,
	"pdf_archivo_id" uuid,
	"xml_archivo_id" uuid,
	"documento_de_libro_id" uuid,
	"verificacion" text NOT NULL,
	"campos_con_diferencias" text[],
	"verificado_por" uuid,
	"verificado_en" timestamp with time zone,
	"escrita_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid NOT NULL,
	"estado_sat" text DEFAULT 'vigente' NOT NULL,
	"anulado_en_la_sat_en" timestamp with time zone,
	"fecha_de_anulacion_sat" date GENERATED ALWAYS AS (((anulado_en_la_sat_en at time zone 'America/Guatemala')::date)) STORED,
	"motivo_de_anulacion_sat" text,
	"medio_de_anulacion" text,
	"anulacion_registrada_por" uuid,
	"anulacion_registrada_en" timestamp with time zone,
	"anulacion_archivo_id" uuid,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "certificaciones_fel_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "certificaciones_fel_id_empresa_origen_unico" UNIQUE("id","empresa_id","origen"),
	CONSTRAINT "certificaciones_fel_id_empresa_origen_medio_unico" UNIQUE("id","empresa_id","origen","medio"),
	CONSTRAINT "certificaciones_fel_autorizacion_unica" UNIQUE("empresa_id","autorizacion"),
	CONSTRAINT "certificaciones_fel_identidad_unica" UNIQUE("empresa_id","tipo_dte","serie","numero"),
	CONSTRAINT "certificaciones_fel_origen_valido" CHECK ("cuentas_por_cobrar"."certificaciones_fel"."origen" in ('venta_formal', 'venta_de_control', 'regularizacion')),
	CONSTRAINT "certificaciones_fel_medio_valido" CHECK ("cuentas_por_cobrar"."certificaciones_fel"."medio" in ('certificador', 'transcripcion', 'importacion')),
	CONSTRAINT "certificaciones_fel_control_solo_transcrito" CHECK ("cuentas_por_cobrar"."certificaciones_fel"."origen" <> 'venta_de_control' or "cuentas_por_cobrar"."certificaciones_fel"."medio" = 'transcripcion'),
	CONSTRAINT "certificaciones_fel_importacion_solo_formal" CHECK ("cuentas_por_cobrar"."certificaciones_fel"."medio" <> 'importacion' or "cuentas_por_cobrar"."certificaciones_fel"."origen" = 'venta_formal'),
	CONSTRAINT "certificaciones_fel_subtipo_valido" CHECK ("cuentas_por_cobrar"."certificaciones_fel"."subtipo_de_importacion" is null or "cuentas_por_cobrar"."certificaciones_fel"."subtipo_de_importacion" in ('xml', 'excel')),
	CONSTRAINT "certificaciones_fel_subtipo_en_importacion" CHECK (("cuentas_por_cobrar"."certificaciones_fel"."medio" = 'importacion') = ("cuentas_por_cobrar"."certificaciones_fel"."subtipo_de_importacion" is not null)),
	CONSTRAINT "certificaciones_fel_lote_en_importacion" CHECK (("cuentas_por_cobrar"."certificaciones_fel"."medio" = 'importacion') = ("cuentas_por_cobrar"."certificaciones_fel"."importacion_id" is not null)),
	CONSTRAINT "certificaciones_fel_tipo_dte_valido" CHECK ("cuentas_por_cobrar"."certificaciones_fel"."tipo_dte" in ('FACT', 'FCAM', 'FPEQ', 'FCAP', 'FARP', 'FCRP', 'FPEC', 'FCPC', 'RECI')),
	CONSTRAINT "certificaciones_fel_serie_larga" CHECK (char_length(btrim("cuentas_por_cobrar"."certificaciones_fel"."serie")) between 1 and 20),
	CONSTRAINT "certificaciones_fel_numero_largo" CHECK (char_length(btrim("cuentas_por_cobrar"."certificaciones_fel"."numero")) between 1 and 20),
	CONSTRAINT "certificaciones_fel_nit_del_emisor_largo" CHECK (char_length(btrim("cuentas_por_cobrar"."certificaciones_fel"."nit_del_emisor")) between 1 and 20),
	CONSTRAINT "certificaciones_fel_nit_del_certificador_largo" CHECK ("cuentas_por_cobrar"."certificaciones_fel"."nit_del_certificador" is null or char_length(btrim("cuentas_por_cobrar"."certificaciones_fel"."nit_del_certificador")) between 1 and 20),
	CONSTRAINT "certificaciones_fel_nombre_del_certificador_largo" CHECK ("cuentas_por_cobrar"."certificaciones_fel"."nombre_del_certificador" is null or char_length(btrim("cuentas_por_cobrar"."certificaciones_fel"."nombre_del_certificador")) between 1 and 200),
	CONSTRAINT "certificaciones_fel_establecimiento_positivo" CHECK ("cuentas_por_cobrar"."certificaciones_fel"."codigo_de_establecimiento" is null or "cuentas_por_cobrar"."certificaciones_fel"."codigo_de_establecimiento" > 0),
	CONSTRAINT "certificaciones_fel_fecha_de_guatemala" CHECK ("cuentas_por_cobrar"."certificaciones_fel"."emitido_en" is null or "cuentas_por_cobrar"."certificaciones_fel"."fecha_de_emision" = ("cuentas_por_cobrar"."certificaciones_fel"."emitido_en" at time zone 'America/Guatemala')::date),
	CONSTRAINT "certificaciones_fel_datos_del_certificador" CHECK (("cuentas_por_cobrar"."certificaciones_fel"."medio" <> 'certificador' and "cuentas_por_cobrar"."certificaciones_fel"."subtipo_de_importacion" is distinct from 'xml')
      or (num_nonnulls("cuentas_por_cobrar"."certificaciones_fel"."certificado_en", "cuentas_por_cobrar"."certificaciones_fel"."nit_del_certificador", "cuentas_por_cobrar"."certificaciones_fel"."emitido_en", "cuentas_por_cobrar"."certificaciones_fel"."codigo_de_establecimiento", "cuentas_por_cobrar"."certificaciones_fel"."xml_archivo_id") = 5)),
	CONSTRAINT "certificaciones_fel_xml_solo_con_prueba" CHECK ("cuentas_por_cobrar"."certificaciones_fel"."xml_archivo_id" is null or "cuentas_por_cobrar"."certificaciones_fel"."medio" = 'certificador' or "cuentas_por_cobrar"."certificaciones_fel"."subtipo_de_importacion" = 'xml'),
	CONSTRAINT "certificaciones_fel_pdf_y_xml_distintos" CHECK ("cuentas_por_cobrar"."certificaciones_fel"."pdf_archivo_id" is null or "cuentas_por_cobrar"."certificaciones_fel"."xml_archivo_id" is null or "cuentas_por_cobrar"."certificaciones_fel"."pdf_archivo_id" <> "cuentas_por_cobrar"."certificaciones_fel"."xml_archivo_id"),
	CONSTRAINT "certificaciones_fel_pdf_y_anulacion_distintos" CHECK ("cuentas_por_cobrar"."certificaciones_fel"."pdf_archivo_id" is null or "cuentas_por_cobrar"."certificaciones_fel"."anulacion_archivo_id" is null or "cuentas_por_cobrar"."certificaciones_fel"."pdf_archivo_id" <> "cuentas_por_cobrar"."certificaciones_fel"."anulacion_archivo_id"),
	CONSTRAINT "certificaciones_fel_xml_y_anulacion_distintos" CHECK ("cuentas_por_cobrar"."certificaciones_fel"."xml_archivo_id" is null or "cuentas_por_cobrar"."certificaciones_fel"."anulacion_archivo_id" is null or "cuentas_por_cobrar"."certificaciones_fel"."xml_archivo_id" <> "cuentas_por_cobrar"."certificaciones_fel"."anulacion_archivo_id"),
	CONSTRAINT "certificaciones_fel_verificacion_valida" CHECK ("cuentas_por_cobrar"."certificaciones_fel"."verificacion" in ('sin_verificar', 'verificado', 'con_diferencias', 'no_encontrado')),
	CONSTRAINT "certificaciones_fel_verificada_con_fecha" CHECK (("cuentas_por_cobrar"."certificaciones_fel"."verificacion" = 'sin_verificar') = ("cuentas_por_cobrar"."certificaciones_fel"."verificado_en" is null)),
	CONSTRAINT "certificaciones_fel_nacen_sin_verificar" CHECK ("cuentas_por_cobrar"."certificaciones_fel"."verificacion" <> 'sin_verificar' or "cuentas_por_cobrar"."certificaciones_fel"."medio" = 'transcripcion' or "cuentas_por_cobrar"."certificaciones_fel"."subtipo_de_importacion" = 'excel'),
	CONSTRAINT "certificaciones_fel_verificada_por_persona" CHECK ("cuentas_por_cobrar"."certificaciones_fel"."verificacion" = 'sin_verificar' or "cuentas_por_cobrar"."certificaciones_fel"."verificado_por" is not null
      or ("cuentas_por_cobrar"."certificaciones_fel"."verificacion" = 'verificado' and ("cuentas_por_cobrar"."certificaciones_fel"."medio" = 'certificador' or "cuentas_por_cobrar"."certificaciones_fel"."subtipo_de_importacion" = 'xml'))),
	CONSTRAINT "certificaciones_fel_verifica_otro" CHECK ("cuentas_por_cobrar"."certificaciones_fel"."verificado_por" is null or "cuentas_por_cobrar"."certificaciones_fel"."verificado_por" <> "cuentas_por_cobrar"."certificaciones_fel"."escrita_por"),
	CONSTRAINT "certificaciones_fel_diferencias_conocidas" CHECK ("cuentas_por_cobrar"."certificaciones_fel"."campos_con_diferencias" is null or "cuentas_por_cobrar"."certificaciones_fel"."campos_con_diferencias" <@ array['tipo_dte', 'serie', 'numero', 'fecha_de_emision', 'nit_del_emisor', 'codigo_de_establecimiento', 'total', 'nit_del_receptor']::text[]),
	CONSTRAINT "certificaciones_fel_diferencias_coherentes" CHECK (("cuentas_por_cobrar"."certificaciones_fel"."verificacion" = 'con_diferencias') = ("cuentas_por_cobrar"."certificaciones_fel"."campos_con_diferencias" is not null and cardinality("cuentas_por_cobrar"."certificaciones_fel"."campos_con_diferencias") > 0)),
	CONSTRAINT "certificaciones_fel_estado_sat_valido" CHECK ("cuentas_por_cobrar"."certificaciones_fel"."estado_sat" in ('vigente', 'anulado')),
	CONSTRAINT "certificaciones_fel_anulacion_completa" CHECK (("cuentas_por_cobrar"."certificaciones_fel"."estado_sat" = 'anulado') = (num_nonnulls("cuentas_por_cobrar"."certificaciones_fel"."anulado_en_la_sat_en", "cuentas_por_cobrar"."certificaciones_fel"."motivo_de_anulacion_sat", "cuentas_por_cobrar"."certificaciones_fel"."medio_de_anulacion", "cuentas_por_cobrar"."certificaciones_fel"."anulacion_registrada_por", "cuentas_por_cobrar"."certificaciones_fel"."anulacion_registrada_en") = 5)),
	CONSTRAINT "certificaciones_fel_constancia_con_anulacion" CHECK ("cuentas_por_cobrar"."certificaciones_fel"."anulacion_archivo_id" is null or "cuentas_por_cobrar"."certificaciones_fel"."estado_sat" = 'anulado'),
	CONSTRAINT "certificaciones_fel_medio_de_anulacion_valido" CHECK ("cuentas_por_cobrar"."certificaciones_fel"."medio_de_anulacion" is null or "cuentas_por_cobrar"."certificaciones_fel"."medio_de_anulacion" in ('certificador', 'transcripcion')),
	CONSTRAINT "certificaciones_fel_motivo_de_anulacion_largo" CHECK ("cuentas_por_cobrar"."certificaciones_fel"."motivo_de_anulacion_sat" is null or char_length(btrim("cuentas_por_cobrar"."certificaciones_fel"."motivo_de_anulacion_sat")) between 1 and 255)
);
--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."certificaciones_fel" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cuentas_por_cobrar"."componentes_de_combo" (
	"empresa_id" uuid NOT NULL,
	"combo_id" uuid NOT NULL,
	"producto_id" uuid NOT NULL,
	"cantidad" numeric(14, 4) NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "componentes_de_combo_combo_id_producto_id_pk" PRIMARY KEY("combo_id","producto_id"),
	CONSTRAINT "componentes_de_combo_distintos" CHECK ("cuentas_por_cobrar"."componentes_de_combo"."combo_id" <> "cuentas_por_cobrar"."componentes_de_combo"."producto_id"),
	CONSTRAINT "componentes_de_combo_cantidad_positiva" CHECK ("cuentas_por_cobrar"."componentes_de_combo"."cantidad" > 0)
);
--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."componentes_de_combo" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cuentas_por_cobrar"."menus_del_dia" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"fecha" date NOT NULL,
	"nombre" text NOT NULL,
	"activo" boolean DEFAULT true NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "menus_del_dia_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "menus_del_dia_fecha_nombre_unico" UNIQUE("empresa_id","fecha","nombre"),
	CONSTRAINT "menus_del_dia_nombre_largo" CHECK (char_length(btrim("cuentas_por_cobrar"."menus_del_dia"."nombre")) between 1 and 80)
);
--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."menus_del_dia" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cuentas_por_cobrar"."renglones_de_menu" (
	"empresa_id" uuid NOT NULL,
	"menu_id" uuid NOT NULL,
	"producto_id" uuid NOT NULL,
	"precio_del_dia" numeric(14, 2),
	"cupo" integer,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "renglones_de_menu_menu_id_producto_id_pk" PRIMARY KEY("menu_id","producto_id"),
	CONSTRAINT "renglones_de_menu_precio_positivo" CHECK ("cuentas_por_cobrar"."renglones_de_menu"."precio_del_dia" is null or "cuentas_por_cobrar"."renglones_de_menu"."precio_del_dia" > 0),
	CONSTRAINT "renglones_de_menu_cupo_no_negativo" CHECK ("cuentas_por_cobrar"."renglones_de_menu"."cupo" is null or "cuentas_por_cobrar"."renglones_de_menu"."cupo" >= 0)
);
--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."renglones_de_menu" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cuentas_por_cobrar"."formas_de_venta" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"nombre" text NOT NULL,
	"activa" boolean DEFAULT true NOT NULL,
	"modo_fel" text,
	"clase" text GENERATED ALWAYS AS (case when modo_fel is null then 'control' else 'formal' end) STORED NOT NULL,
	"conexion_fel_id" uuid,
	"tipo_dte" text,
	"localidad_id" uuid,
	"titulo_del_comprobante" text DEFAULT 'Comprobante de venta' NOT NULL,
	"aplica_a_todas_las_cajas" boolean DEFAULT true NOT NULL,
	"aplica_a_todos_los_usuarios" boolean DEFAULT true NOT NULL,
	"plantilla" text NOT NULL,
	"admite_credito" boolean DEFAULT false NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "formas_de_venta_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "formas_de_venta_id_empresa_clase_unico" UNIQUE("id","empresa_id","clase"),
	CONSTRAINT "formas_de_venta_nombre_largo" CHECK (char_length(btrim("cuentas_por_cobrar"."formas_de_venta"."nombre")) between 1 and 80),
	CONSTRAINT "formas_de_venta_modo_fel_valido" CHECK ("cuentas_por_cobrar"."formas_de_venta"."modo_fel" is null or "cuentas_por_cobrar"."formas_de_venta"."modo_fel" in ('certificador', 'transcrito')),
	CONSTRAINT "formas_de_venta_conexion_con_certificador" CHECK (coalesce("cuentas_por_cobrar"."formas_de_venta"."modo_fel" = 'certificador', false) = ("cuentas_por_cobrar"."formas_de_venta"."conexion_fel_id" is not null)),
	CONSTRAINT "formas_de_venta_tipo_dte_valido" CHECK ("cuentas_por_cobrar"."formas_de_venta"."tipo_dte" is null or "cuentas_por_cobrar"."formas_de_venta"."tipo_dte" in ('FACT', 'FCAM', 'FPEQ', 'FCAP', 'FARP', 'FCRP', 'FPEC', 'FCPC', 'RECI')),
	CONSTRAINT "formas_de_venta_tipo_dte_solo_formal" CHECK (("cuentas_por_cobrar"."formas_de_venta"."modo_fel" is null) = ("cuentas_por_cobrar"."formas_de_venta"."tipo_dte" is null)),
	CONSTRAINT "formas_de_venta_localidad_solo_formal" CHECK (("cuentas_por_cobrar"."formas_de_venta"."modo_fel" is null) = ("cuentas_por_cobrar"."formas_de_venta"."localidad_id" is null)),
	CONSTRAINT "formas_de_venta_titulo_valido" CHECK ("cuentas_por_cobrar"."formas_de_venta"."titulo_del_comprobante" in ('Comprobante de venta', 'Nota de venta', 'Ticket', 'Comprobante de pedido')),
	CONSTRAINT "formas_de_venta_plantilla_valida" CHECK ("cuentas_por_cobrar"."formas_de_venta"."plantilla" in ('ticket_58', 'ticket_80', 'media_carta'))
);
--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."formas_de_venta" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cuentas_por_cobrar"."formas_por_caja" (
	"empresa_id" uuid NOT NULL,
	"forma_id" uuid NOT NULL,
	"caja_id" uuid NOT NULL,
	"predeterminada" boolean DEFAULT false NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "formas_por_caja_forma_id_caja_id_pk" PRIMARY KEY("forma_id","caja_id")
);
--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."formas_por_caja" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cuentas_por_cobrar"."formas_por_usuario" (
	"empresa_id" uuid NOT NULL,
	"forma_id" uuid NOT NULL,
	"usuario_id" uuid NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "formas_por_usuario_forma_id_usuario_id_pk" PRIMARY KEY("forma_id","usuario_id")
);
--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."formas_por_usuario" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cuentas_por_cobrar"."funciones_de_empresa" (
	"empresa_id" uuid PRIMARY KEY NOT NULL,
	"caja" boolean NOT NULL,
	"credito" boolean NOT NULL,
	"cartera" boolean NOT NULL,
	"control_de_existencias" boolean NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "funciones_de_empresa_credito_exige_cartera" CHECK (not "cuentas_por_cobrar"."funciones_de_empresa"."credito" or "cuentas_por_cobrar"."funciones_de_empresa"."cartera")
);
--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."funciones_de_empresa" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cuentas_por_cobrar"."inventarios_periodicos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"fecha" date NOT NULL,
	"tipo" text NOT NULL,
	"valor" numeric(14, 2) NOT NULL,
	"detalle_archivo_id" uuid,
	"contado_por" uuid NOT NULL,
	"autorizado_por" uuid NOT NULL,
	"motivo" text NOT NULL,
	"estado" text DEFAULT 'vigente' NOT NULL,
	"anulado_en" timestamp with time zone,
	"anulado_por" uuid,
	"motivo_de_anulacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "inventarios_periodicos_tipo_valido" CHECK ("cuentas_por_cobrar"."inventarios_periodicos"."tipo" in ('cambio_de_control', 'cierre')),
	CONSTRAINT "inventarios_periodicos_valor_no_negativo" CHECK ("cuentas_por_cobrar"."inventarios_periodicos"."valor" >= 0),
	CONSTRAINT "inventarios_periodicos_estado_valido" CHECK ("cuentas_por_cobrar"."inventarios_periodicos"."estado" in ('vigente', 'anulada')),
	CONSTRAINT "inventarios_periodicos_motivo_largo" CHECK (char_length(btrim("cuentas_por_cobrar"."inventarios_periodicos"."motivo")) between 1 and 500),
	CONSTRAINT "inventarios_periodicos_anulacion_completa" CHECK (("cuentas_por_cobrar"."inventarios_periodicos"."estado" = 'anulada') = (num_nonnulls("cuentas_por_cobrar"."inventarios_periodicos"."anulado_en", "cuentas_por_cobrar"."inventarios_periodicos"."anulado_por", "cuentas_por_cobrar"."inventarios_periodicos"."motivo_de_anulacion") = 3)),
	CONSTRAINT "inventarios_periodicos_motivo_de_anulacion_largo" CHECK ("cuentas_por_cobrar"."inventarios_periodicos"."motivo_de_anulacion" is null or char_length(btrim("cuentas_por_cobrar"."inventarios_periodicos"."motivo_de_anulacion")) between 1 and 300)
);
--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."inventarios_periodicos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cuentas_por_cobrar"."importaciones_de_ventas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"subtipo" text NOT NULL,
	"sha256" text NOT NULL,
	"nombre_del_archivo" text NOT NULL,
	"archivo_id" uuid,
	"fecha_de_inicio" date NOT NULL,
	"documentos" integer NOT NULL,
	"lineas" integer NOT NULL,
	"total" numeric(14, 2) NOT NULL,
	"emision_desde" date NOT NULL,
	"emision_hasta" date NOT NULL,
	"parametros" jsonb NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "importaciones_de_ventas_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "importaciones_de_ventas_sha256_unico" UNIQUE("empresa_id","sha256"),
	CONSTRAINT "importaciones_de_ventas_subtipo_valido" CHECK ("cuentas_por_cobrar"."importaciones_de_ventas"."subtipo" in ('xml', 'excel')),
	CONSTRAINT "importaciones_de_ventas_sha256_valido" CHECK ("cuentas_por_cobrar"."importaciones_de_ventas"."sha256" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "importaciones_de_ventas_nombre_largo" CHECK (char_length(btrim("cuentas_por_cobrar"."importaciones_de_ventas"."nombre_del_archivo")) between 1 and 200),
	CONSTRAINT "importaciones_de_ventas_archivo_en_excel" CHECK (("cuentas_por_cobrar"."importaciones_de_ventas"."subtipo" = 'excel') = ("cuentas_por_cobrar"."importaciones_de_ventas"."archivo_id" is not null)),
	CONSTRAINT "importaciones_de_ventas_documentos_positivos" CHECK ("cuentas_por_cobrar"."importaciones_de_ventas"."documentos" > 0 and "cuentas_por_cobrar"."importaciones_de_ventas"."lineas" >= "cuentas_por_cobrar"."importaciones_de_ventas"."documentos"),
	CONSTRAINT "importaciones_de_ventas_total_positivo" CHECK ("cuentas_por_cobrar"."importaciones_de_ventas"."total" > 0),
	CONSTRAINT "importaciones_de_ventas_fechas_en_orden" CHECK ("cuentas_por_cobrar"."importaciones_de_ventas"."emision_desde" <= "cuentas_por_cobrar"."importaciones_de_ventas"."emision_hasta"),
	CONSTRAINT "importaciones_de_ventas_parametros_objeto" CHECK (jsonb_typeof("cuentas_por_cobrar"."importaciones_de_ventas"."parametros") = 'object')
);
--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."importaciones_de_ventas" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cuentas_por_cobrar"."lineas_de_venta" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"venta_id" uuid NOT NULL,
	"caja_id" uuid NOT NULL,
	"orden" smallint NOT NULL,
	"producto_id" uuid NOT NULL,
	"linea_de_combo_id" uuid,
	"descripcion" text NOT NULL,
	"tipo" text NOT NULL,
	"descarga" text NOT NULL,
	"articulo_id" uuid,
	"cantidad" numeric(14, 4) NOT NULL,
	"precio_unitario" numeric(14, 2) NOT NULL,
	"descuento" numeric(14, 2) DEFAULT '0' NOT NULL,
	"total" numeric(14, 2) NOT NULL,
	"descuento_dado_por" uuid,
	"clase_fiscal" text NOT NULL,
	"concepto_de_ingreso_id" uuid,
	"costo_al_registrar" numeric(14, 2),
	"estado_de_descarga" text NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "lineas_de_venta_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "lineas_de_venta_orden_unico" UNIQUE("venta_id","orden"),
	CONSTRAINT "lineas_de_venta_descripcion_larga" CHECK (char_length(btrim("cuentas_por_cobrar"."lineas_de_venta"."descripcion")) between 1 and 200),
	CONSTRAINT "lineas_de_venta_tipo_valido" CHECK ("cuentas_por_cobrar"."lineas_de_venta"."tipo" in ('articulo', 'platillo', 'servicio', 'bien_sin_existencia', 'combo')),
	CONSTRAINT "lineas_de_venta_descarga_valida" CHECK ("cuentas_por_cobrar"."lineas_de_venta"."descarga" in ('existencia', 'receta', 'ninguna')),
	CONSTRAINT "lineas_de_venta_clase_fiscal_valida" CHECK ("cuentas_por_cobrar"."lineas_de_venta"."clase_fiscal" in ('gravada', 'exenta')),
	CONSTRAINT "lineas_de_venta_estado_de_descarga_valido" CHECK ("cuentas_por_cobrar"."lineas_de_venta"."estado_de_descarga" in ('no_aplica', 'pendiente', 'hecha', 'revertida')),
	CONSTRAINT "lineas_de_venta_cantidad_positiva" CHECK ("cuentas_por_cobrar"."lineas_de_venta"."cantidad" > 0),
	CONSTRAINT "lineas_de_venta_precio_no_negativo" CHECK ("cuentas_por_cobrar"."lineas_de_venta"."precio_unitario" >= 0),
	CONSTRAINT "lineas_de_venta_total_positivo" CHECK ("cuentas_por_cobrar"."lineas_de_venta"."total" > 0),
	CONSTRAINT "lineas_de_venta_descuento_acotado" CHECK ("cuentas_por_cobrar"."lineas_de_venta"."descuento" >= 0 and "cuentas_por_cobrar"."lineas_de_venta"."descuento" <= round("cuentas_por_cobrar"."lineas_de_venta"."cantidad" * "cuentas_por_cobrar"."lineas_de_venta"."precio_unitario", 2)),
	CONSTRAINT "lineas_de_venta_total_cuadra" CHECK ("cuentas_por_cobrar"."lineas_de_venta"."linea_de_combo_id" is not null or "cuentas_por_cobrar"."lineas_de_venta"."total" = round("cuentas_por_cobrar"."lineas_de_venta"."cantidad" * "cuentas_por_cobrar"."lineas_de_venta"."precio_unitario", 2) - "cuentas_por_cobrar"."lineas_de_venta"."descuento"),
	CONSTRAINT "lineas_de_venta_descuento_con_autor" CHECK ("cuentas_por_cobrar"."lineas_de_venta"."descuento" = 0 or "cuentas_por_cobrar"."lineas_de_venta"."descuento_dado_por" is not null)
);
--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."lineas_de_venta" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cuentas_por_cobrar"."movimientos_de_caja" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"turno_id" uuid NOT NULL,
	"caja_id" uuid NOT NULL,
	"numero" integer NOT NULL,
	"anio_de_numero" integer NOT NULL,
	"tipo" text NOT NULL,
	"confirmacion" text NOT NULL,
	"confirmado_por" uuid,
	"confirmado_en" timestamp with time zone,
	"autorizacion_id" uuid,
	"medio_id" uuid NOT NULL,
	"monto" numeric(14, 2) NOT NULL,
	"concepto_id" uuid,
	"descripcion" text,
	"referencia" text,
	"foto_archivo_id" uuid,
	"movimiento_de_banco_id" uuid,
	"documento_de_inventario_id" uuid,
	"movimiento_relacionado_id" uuid,
	"clave_de_idempotencia" uuid,
	"estado" text DEFAULT 'vigente' NOT NULL,
	"anulado_en" timestamp with time zone,
	"anulado_por" uuid,
	"motivo_de_anulacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "movimientos_de_caja_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "movimientos_de_caja_numero_unico" UNIQUE("empresa_id","anio_de_numero","numero"),
	CONSTRAINT "movimientos_de_caja_tipo_valido" CHECK ("cuentas_por_cobrar"."movimientos_de_caja"."tipo" in ('ingreso', 'gasto', 'compra_de_inventario', 'retiro', 'deposito', 'traslado', 'abono_de_cartera', 'devolucion')),
	CONSTRAINT "movimientos_de_caja_confirmacion_valida" CHECK ("cuentas_por_cobrar"."movimientos_de_caja"."confirmacion" in ('no_aplica', 'en_transito', 'confirmado', 'rechazado')),
	CONSTRAINT "movimientos_de_caja_confirmacion_segun_tipo" CHECK (("cuentas_por_cobrar"."movimientos_de_caja"."tipo" in ('deposito', 'traslado')) = ("cuentas_por_cobrar"."movimientos_de_caja"."confirmacion" <> 'no_aplica')),
	CONSTRAINT "movimientos_de_caja_confirmado_coherente" CHECK (("cuentas_por_cobrar"."movimientos_de_caja"."confirmacion" in ('confirmado', 'rechazado')) = (num_nonnulls("cuentas_por_cobrar"."movimientos_de_caja"."confirmado_por", "cuentas_por_cobrar"."movimientos_de_caja"."confirmado_en") = 2)),
	CONSTRAINT "movimientos_de_caja_confirmado_completo" CHECK (("cuentas_por_cobrar"."movimientos_de_caja"."confirmado_por" is null) = ("cuentas_por_cobrar"."movimientos_de_caja"."confirmado_en" is null)),
	CONSTRAINT "movimientos_de_caja_concepto_en_ingreso_y_gasto" CHECK ("cuentas_por_cobrar"."movimientos_de_caja"."tipo" not in ('ingreso', 'gasto') or "cuentas_por_cobrar"."movimientos_de_caja"."concepto_id" is not null),
	CONSTRAINT "movimientos_de_caja_banco_solo_en_deposito" CHECK ("cuentas_por_cobrar"."movimientos_de_caja"."movimiento_de_banco_id" is null or "cuentas_por_cobrar"."movimientos_de_caja"."tipo" = 'deposito'),
	CONSTRAINT "movimientos_de_caja_inventario_solo_en_compra" CHECK ("cuentas_por_cobrar"."movimientos_de_caja"."documento_de_inventario_id" is null or "cuentas_por_cobrar"."movimientos_de_caja"."tipo" = 'compra_de_inventario'),
	CONSTRAINT "movimientos_de_caja_monto_positivo" CHECK ("cuentas_por_cobrar"."movimientos_de_caja"."monto" > 0),
	CONSTRAINT "movimientos_de_caja_estado_valido" CHECK ("cuentas_por_cobrar"."movimientos_de_caja"."estado" in ('vigente', 'anulada')),
	CONSTRAINT "movimientos_de_caja_descripcion_largo" CHECK ("cuentas_por_cobrar"."movimientos_de_caja"."descripcion" is null or char_length(btrim("cuentas_por_cobrar"."movimientos_de_caja"."descripcion")) between 1 and 200),
	CONSTRAINT "movimientos_de_caja_referencia_largo" CHECK ("cuentas_por_cobrar"."movimientos_de_caja"."referencia" is null or char_length(btrim("cuentas_por_cobrar"."movimientos_de_caja"."referencia")) between 1 and 60),
	CONSTRAINT "movimientos_de_caja_anulacion_completa" CHECK (("cuentas_por_cobrar"."movimientos_de_caja"."estado" = 'anulada') = (num_nonnulls("cuentas_por_cobrar"."movimientos_de_caja"."anulado_en", "cuentas_por_cobrar"."movimientos_de_caja"."anulado_por", "cuentas_por_cobrar"."movimientos_de_caja"."motivo_de_anulacion") = 3)),
	CONSTRAINT "movimientos_de_caja_motivo_de_anulacion_largo" CHECK ("cuentas_por_cobrar"."movimientos_de_caja"."motivo_de_anulacion" is null or char_length(btrim("cuentas_por_cobrar"."movimientos_de_caja"."motivo_de_anulacion")) between 1 and 300)
);
--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."movimientos_de_caja" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cuentas_por_cobrar"."numeraciones_de_control" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"nombre" text NOT NULL,
	"documento" text NOT NULL,
	"forma_id" uuid,
	"clase_de_forma" text,
	"caja_id" uuid,
	"prefijo" text NOT NULL,
	"activa" boolean DEFAULT true NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "numeraciones_de_control_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "numeraciones_de_control_id_empresa_forma_unico" UNIQUE("id","empresa_id","forma_id"),
	CONSTRAINT "numeraciones_de_control_id_empresa_documento_unico" UNIQUE("id","empresa_id","documento"),
	CONSTRAINT "numeraciones_de_control_prefijo_unico" UNIQUE("empresa_id","prefijo"),
	CONSTRAINT "numeraciones_de_control_nombre_largo" CHECK (char_length(btrim("cuentas_por_cobrar"."numeraciones_de_control"."nombre")) between 1 and 80),
	CONSTRAINT "numeraciones_de_control_documento_valido" CHECK ("cuentas_por_cobrar"."numeraciones_de_control"."documento" in ('venta', 'recibo_de_pago', 'recibo_de_cobro')),
	CONSTRAINT "numeraciones_de_control_forma_solo_en_ventas" CHECK (("cuentas_por_cobrar"."numeraciones_de_control"."documento" = 'venta') = ("cuentas_por_cobrar"."numeraciones_de_control"."forma_id" is not null)),
	CONSTRAINT "numeraciones_de_control_clase_de_forma_control" CHECK ("cuentas_por_cobrar"."numeraciones_de_control"."clase_de_forma" = 'control'),
	CONSTRAINT "numeraciones_de_control_clase_con_forma" CHECK (("cuentas_por_cobrar"."numeraciones_de_control"."forma_id" is null) = ("cuentas_por_cobrar"."numeraciones_de_control"."clase_de_forma" is null)),
	CONSTRAINT "numeraciones_de_control_prefijo_valido" CHECK ("cuentas_por_cobrar"."numeraciones_de_control"."prefijo" ~ '^[A-Z0-9]{2,6}$')
);
--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."numeraciones_de_control" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cuentas_por_cobrar"."pagos_de_venta" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"venta_id" uuid NOT NULL,
	"caja_id" uuid NOT NULL,
	"turno_id" uuid,
	"clase_de_caja" text NOT NULL,
	"medio_id" uuid NOT NULL,
	"monto" numeric(14, 2) NOT NULL,
	"recibido" numeric(14, 2),
	"vuelto" numeric(14, 2),
	"referencia" text,
	"banco_del_cheque" text,
	"vigente" boolean DEFAULT true NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "pagos_de_venta_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "pagos_de_venta_turno_segun_la_caja" CHECK (("cuentas_por_cobrar"."pagos_de_venta"."clase_de_caja" = 'con_turno') = ("cuentas_por_cobrar"."pagos_de_venta"."turno_id" is not null)),
	CONSTRAINT "pagos_de_venta_monto_positivo" CHECK ("cuentas_por_cobrar"."pagos_de_venta"."monto" > 0),
	CONSTRAINT "pagos_de_venta_vuelto_cuadra" CHECK (("cuentas_por_cobrar"."pagos_de_venta"."recibido" is null and "cuentas_por_cobrar"."pagos_de_venta"."vuelto" is null) or ("cuentas_por_cobrar"."pagos_de_venta"."vuelto" = "cuentas_por_cobrar"."pagos_de_venta"."recibido" - "cuentas_por_cobrar"."pagos_de_venta"."monto" and "cuentas_por_cobrar"."pagos_de_venta"."vuelto" >= 0)),
	CONSTRAINT "pagos_de_venta_referencia_larga" CHECK ("cuentas_por_cobrar"."pagos_de_venta"."referencia" is null or char_length(btrim("cuentas_por_cobrar"."pagos_de_venta"."referencia")) between 1 and 60),
	CONSTRAINT "pagos_de_venta_banco_del_cheque_largo" CHECK ("cuentas_por_cobrar"."pagos_de_venta"."banco_del_cheque" is null or char_length(btrim("cuentas_por_cobrar"."pagos_de_venta"."banco_del_cheque")) between 1 and 60)
);
--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."pagos_de_venta" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cuentas_por_cobrar"."productos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"nombre" text NOT NULL,
	"codigo" text,
	"tipo" text NOT NULL,
	"articulo_id" uuid,
	"descarga" text NOT NULL,
	"precio" numeric(14, 2) NOT NULL,
	"categoria_de_venta" text,
	"concepto_de_ingreso_id" uuid,
	"clase_fiscal" text DEFAULT 'gravada' NOT NULL,
	"foto_archivo_id" uuid,
	"activo" boolean DEFAULT true NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "productos_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "productos_tipo_valido" CHECK ("cuentas_por_cobrar"."productos"."tipo" in ('articulo', 'platillo', 'servicio', 'bien_sin_existencia', 'combo')),
	CONSTRAINT "productos_descarga_valida" CHECK ("cuentas_por_cobrar"."productos"."descarga" in ('existencia', 'receta', 'ninguna')),
	CONSTRAINT "productos_articulo_segun_tipo" CHECK (("cuentas_por_cobrar"."productos"."articulo_id" is not null) = ("cuentas_por_cobrar"."productos"."tipo" in ('articulo', 'platillo'))),
	CONSTRAINT "productos_descarga_segun_tipo" CHECK (case "cuentas_por_cobrar"."productos"."tipo"
      when 'articulo' then "cuentas_por_cobrar"."productos"."descarga" = 'existencia'
      when 'platillo' then "cuentas_por_cobrar"."productos"."descarga" in ('existencia', 'receta')
      else "cuentas_por_cobrar"."productos"."descarga" = 'ninguna' end),
	CONSTRAINT "productos_nombre_largo" CHECK (char_length(btrim("cuentas_por_cobrar"."productos"."nombre")) between 1 and 120),
	CONSTRAINT "productos_codigo_largo" CHECK ("cuentas_por_cobrar"."productos"."codigo" is null or char_length(btrim("cuentas_por_cobrar"."productos"."codigo")) between 1 and 40),
	CONSTRAINT "productos_categoria_de_venta_largo" CHECK ("cuentas_por_cobrar"."productos"."categoria_de_venta" is null or char_length(btrim("cuentas_por_cobrar"."productos"."categoria_de_venta")) between 1 and 40),
	CONSTRAINT "productos_precio_positivo" CHECK ("cuentas_por_cobrar"."productos"."precio" > 0),
	CONSTRAINT "productos_clase_fiscal_valida" CHECK ("cuentas_por_cobrar"."productos"."clase_fiscal" in ('gravada', 'exenta'))
);
--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."productos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cuentas_por_cobrar"."arqueos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"turno_id" uuid NOT NULL,
	"caja_id" uuid NOT NULL,
	"clase" text NOT NULL,
	"realizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"arqueado_por" uuid NOT NULL,
	"conteo" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"efectivo_contado" numeric(14, 2) NOT NULL,
	"efectivo_esperado" numeric(14, 2) NOT NULL,
	"diferencia" numeric(14, 2) NOT NULL,
	"otros_medios" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"cheques" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"cheques_contados" numeric(14, 2) DEFAULT '0' NOT NULL,
	"cheques_esperados" numeric(14, 2) DEFAULT '0' NOT NULL,
	"diferencia_de_cheques" numeric(14, 2) DEFAULT '0' NOT NULL,
	"motivo_de_diferencia" text,
	"era_ciego" boolean DEFAULT false NOT NULL,
	"estado" text DEFAULT 'vigente' NOT NULL,
	"anulado_en" timestamp with time zone,
	"anulado_por" uuid,
	"motivo_de_anulacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "arqueos_clase_valida" CHECK ("cuentas_por_cobrar"."arqueos"."clase" in ('parcial', 'de_cierre')),
	CONSTRAINT "arqueos_estado_valido" CHECK ("cuentas_por_cobrar"."arqueos"."estado" in ('vigente', 'anulada')),
	CONSTRAINT "arqueos_conteo_acotado" CHECK (jsonb_typeof("cuentas_por_cobrar"."arqueos"."conteo") = 'array' and jsonb_array_length("cuentas_por_cobrar"."arqueos"."conteo") <= 40),
	CONSTRAINT "arqueos_otros_medios_acotados" CHECK (jsonb_typeof("cuentas_por_cobrar"."arqueos"."otros_medios") = 'array' and jsonb_array_length("cuentas_por_cobrar"."arqueos"."otros_medios") <= 20),
	CONSTRAINT "arqueos_cheques_acotados" CHECK (jsonb_typeof("cuentas_por_cobrar"."arqueos"."cheques") = 'array' and jsonb_array_length("cuentas_por_cobrar"."arqueos"."cheques") <= 200),
	CONSTRAINT "arqueos_diferencia_cuadra" CHECK ("cuentas_por_cobrar"."arqueos"."diferencia" = "cuentas_por_cobrar"."arqueos"."efectivo_contado" - "cuentas_por_cobrar"."arqueos"."efectivo_esperado"),
	CONSTRAINT "arqueos_diferencia_de_cheques_cuadra" CHECK ("cuentas_por_cobrar"."arqueos"."diferencia_de_cheques" = "cuentas_por_cobrar"."arqueos"."cheques_contados" - "cuentas_por_cobrar"."arqueos"."cheques_esperados"),
	CONSTRAINT "arqueos_motivo_de_diferencia_largo" CHECK ("cuentas_por_cobrar"."arqueos"."motivo_de_diferencia" is null or char_length(btrim("cuentas_por_cobrar"."arqueos"."motivo_de_diferencia")) between 1 and 300),
	CONSTRAINT "arqueos_anulacion_completa" CHECK (("cuentas_por_cobrar"."arqueos"."estado" = 'anulada') = (num_nonnulls("cuentas_por_cobrar"."arqueos"."anulado_en", "cuentas_por_cobrar"."arqueos"."anulado_por", "cuentas_por_cobrar"."arqueos"."motivo_de_anulacion") = 3)),
	CONSTRAINT "arqueos_motivo_de_anulacion_largo" CHECK ("cuentas_por_cobrar"."arqueos"."motivo_de_anulacion" is null or char_length(btrim("cuentas_por_cobrar"."arqueos"."motivo_de_anulacion")) between 1 and 300)
);
--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."arqueos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cuentas_por_cobrar"."turnos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"caja_id" uuid NOT NULL,
	"clase_de_caja" text DEFAULT 'con_turno' NOT NULL,
	"numero" integer NOT NULL,
	"anio_de_numero" integer NOT NULL,
	"responsable_id" uuid NOT NULL,
	"abierto_en" timestamp with time zone DEFAULT now() NOT NULL,
	"cerrado_en" timestamp with time zone,
	"fecha_de_operacion" date NOT NULL,
	"fondo_inicial" numeric(14, 2) NOT NULL,
	"estado" text DEFAULT 'abierto' NOT NULL,
	"foto_de_cierre" jsonb,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "turnos_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "turnos_id_caja_empresa_unico" UNIQUE("id","caja_id","empresa_id"),
	CONSTRAINT "turnos_numero_unico" UNIQUE("empresa_id","anio_de_numero","numero"),
	CONSTRAINT "turnos_clase_de_caja_con_turno" CHECK ("cuentas_por_cobrar"."turnos"."clase_de_caja" = 'con_turno'),
	CONSTRAINT "turnos_estado_valido" CHECK ("cuentas_por_cobrar"."turnos"."estado" in ('abierto', 'cerrado')),
	CONSTRAINT "turnos_cierre_coherente" CHECK (("cuentas_por_cobrar"."turnos"."estado" = 'cerrado') = ("cuentas_por_cobrar"."turnos"."cerrado_en" is not null)),
	CONSTRAINT "turnos_foto_de_cierre_coherente" CHECK (("cuentas_por_cobrar"."turnos"."estado" = 'cerrado') = ("cuentas_por_cobrar"."turnos"."foto_de_cierre" is not null)),
	CONSTRAINT "turnos_fondo_no_negativo" CHECK ("cuentas_por_cobrar"."turnos"."fondo_inicial" >= 0)
);
--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."turnos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cuentas_por_cobrar"."ventas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"clave_de_idempotencia" uuid NOT NULL,
	"hash_del_contenido" text NOT NULL,
	"caja_id" uuid NOT NULL,
	"turno_id" uuid,
	"clase_de_caja" text NOT NULL,
	"forma_id" uuid NOT NULL,
	"clase" text NOT NULL,
	"numeracion_id" uuid,
	"numero" integer NOT NULL,
	"anio_de_numero" integer NOT NULL,
	"numero_impreso" text,
	"vendida_en" timestamp with time zone NOT NULL,
	"fecha" date NOT NULL,
	"entrega" text NOT NULL,
	"entregada_en" timestamp with time zone,
	"cuenta_id" uuid DEFAULT nullif(current_setting('app.cuenta_id', true), '')::uuid NOT NULL,
	"cliente_id" uuid,
	"nombre_del_cliente" text NOT NULL,
	"nit_receptor" text,
	"condicion" text NOT NULL,
	"subtotal" numeric(14, 2) NOT NULL,
	"descuento" numeric(14, 2) DEFAULT '0' NOT NULL,
	"total" numeric(14, 2) NOT NULL,
	"costo_al_registrar" numeric(14, 2),
	"moneda" char(3) DEFAULT 'GTQ' NOT NULL,
	"tipo_de_cambio" numeric(16, 8) DEFAULT '1' NOT NULL,
	"inscrita_al_vender" boolean NOT NULL,
	"motivo_de_control" text,
	"motivo_de_control_texto" text,
	"regimen_iva" text,
	"regimen_isr" text,
	"foto_fiscal" jsonb NOT NULL,
	"estado_fiscal" text NOT NULL,
	"certificacion_id" uuid,
	"origen_de_certificacion" text GENERATED ALWAYS AS (case clase when 'formal' then 'venta_formal' else 'venta_de_control' end) STORED,
	"medio_de_certificacion" text GENERATED ALWAYS AS (case when estado_fiscal in ('certificado', 'aceptado') then 'certificador' when estado_fiscal = 'importado' then 'importacion' else 'transcripcion' end) STORED,
	"importacion_id" uuid,
	"cargo_id" uuid,
	"autorizacion_de_anulacion_id" uuid,
	"documento_de_inventario_id" uuid,
	"vendida_por" uuid NOT NULL,
	"estado" text DEFAULT 'vigente' NOT NULL,
	"fecha_de_anulacion" date,
	"anulado_en" timestamp with time zone,
	"anulado_por" uuid,
	"motivo_de_anulacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	"actualizado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid,
	CONSTRAINT "ventas_id_empresa_unico" UNIQUE("id","empresa_id"),
	CONSTRAINT "ventas_id_caja_empresa_unico" UNIQUE("id","caja_id","empresa_id"),
	CONSTRAINT "ventas_idempotencia_unica" UNIQUE("empresa_id","caja_id","vendida_por","clave_de_idempotencia"),
	CONSTRAINT "ventas_certificacion_unica" UNIQUE("certificacion_id"),
	CONSTRAINT "ventas_clase_valida" CHECK ("cuentas_por_cobrar"."ventas"."clase" in ('formal', 'control')),
	CONSTRAINT "ventas_clase_de_caja_valida" CHECK ("cuentas_por_cobrar"."ventas"."clase_de_caja" in ('con_turno', 'directa')),
	CONSTRAINT "ventas_turno_segun_la_caja" CHECK (("cuentas_por_cobrar"."ventas"."clase_de_caja" = 'con_turno') = ("cuentas_por_cobrar"."ventas"."turno_id" is not null)),
	CONSTRAINT "ventas_entrega_valida" CHECK ("cuentas_por_cobrar"."ventas"."entrega" in ('entregada', 'pendiente')),
	CONSTRAINT "ventas_entregada_con_fecha" CHECK (("cuentas_por_cobrar"."ventas"."entrega" = 'entregada') = ("cuentas_por_cobrar"."ventas"."entregada_en" is not null)),
	CONSTRAINT "ventas_condicion_valida" CHECK ("cuentas_por_cobrar"."ventas"."condicion" in ('contado', 'credito', 'mixto')),
	CONSTRAINT "ventas_credito_con_cliente" CHECK ("cuentas_por_cobrar"."ventas"."condicion" = 'contado' or "cuentas_por_cobrar"."ventas"."cliente_id" is not null),
	CONSTRAINT "ventas_total_cuadra" CHECK ("cuentas_por_cobrar"."ventas"."total" = "cuentas_por_cobrar"."ventas"."subtotal" - "cuentas_por_cobrar"."ventas"."descuento"),
	CONSTRAINT "ventas_total_positivo" CHECK ("cuentas_por_cobrar"."ventas"."total" > 0),
	CONSTRAINT "ventas_descuento_no_negativo" CHECK ("cuentas_por_cobrar"."ventas"."descuento" >= 0),
	CONSTRAINT "ventas_solo_quetzales" CHECK ("cuentas_por_cobrar"."ventas"."moneda" = 'GTQ' and "cuentas_por_cobrar"."ventas"."tipo_de_cambio" = 1),
	CONSTRAINT "ventas_numero_positivo" CHECK ("cuentas_por_cobrar"."ventas"."numero" > 0 and "cuentas_por_cobrar"."ventas"."anio_de_numero" >= 0),
	CONSTRAINT "ventas_nombre_del_cliente_largo" CHECK (char_length(btrim("cuentas_por_cobrar"."ventas"."nombre_del_cliente")) between 1 and 200),
	CONSTRAINT "ventas_nit_solo_en_formal" CHECK ("cuentas_por_cobrar"."ventas"."clase" = 'formal' or "cuentas_por_cobrar"."ventas"."nit_receptor" is null),
	CONSTRAINT "ventas_nit_receptor_largo" CHECK ("cuentas_por_cobrar"."ventas"."nit_receptor" is null or char_length(btrim("cuentas_por_cobrar"."ventas"."nit_receptor")) between 1 and 20),
	CONSTRAINT "ventas_regimen_iva_largo" CHECK ("cuentas_por_cobrar"."ventas"."regimen_iva" is null or char_length(btrim("cuentas_por_cobrar"."ventas"."regimen_iva")) between 1 and 40),
	CONSTRAINT "ventas_regimen_isr_largo" CHECK ("cuentas_por_cobrar"."ventas"."regimen_isr" is null or char_length(btrim("cuentas_por_cobrar"."ventas"."regimen_isr")) between 1 and 40),
	CONSTRAINT "ventas_foto_fiscal_acotada" CHECK (jsonb_typeof("cuentas_por_cobrar"."ventas"."foto_fiscal") = 'object' and octet_length("cuentas_por_cobrar"."ventas"."foto_fiscal"::text) <= 8192),
	CONSTRAINT "ventas_motivo_valido" CHECK ("cuentas_por_cobrar"."ventas"."motivo_de_control" is null or "cuentas_por_cobrar"."ventas"."motivo_de_control" in ('pedido_sin_entrega', 'fel_externa', 'consolidar_al_cierre', 'contingencia', 'pendiente_de_fel', 'otro')),
	CONSTRAINT "ventas_motivo_solo_en_control" CHECK ("cuentas_por_cobrar"."ventas"."clase" = 'control' or "cuentas_por_cobrar"."ventas"."motivo_de_control" is null),
	CONSTRAINT "ventas_motivo_en_empresa_inscrita" CHECK (not ("cuentas_por_cobrar"."ventas"."clase" = 'control' and "cuentas_por_cobrar"."ventas"."inscrita_al_vender" and "cuentas_por_cobrar"."ventas"."motivo_de_control" is null)),
	CONSTRAINT "ventas_pedido_sin_entrega_pendiente" CHECK ("cuentas_por_cobrar"."ventas"."motivo_de_control" is distinct from 'pedido_sin_entrega' or "cuentas_por_cobrar"."ventas"."entrega" = 'pendiente'),
	CONSTRAINT "ventas_motivo_otro_con_texto" CHECK ("cuentas_por_cobrar"."ventas"."motivo_de_control" is distinct from 'otro' or "cuentas_por_cobrar"."ventas"."motivo_de_control_texto" is not null),
	CONSTRAINT "ventas_motivo_texto_largo" CHECK ("cuentas_por_cobrar"."ventas"."motivo_de_control_texto" is null or char_length(btrim("cuentas_por_cobrar"."ventas"."motivo_de_control_texto")) between 1 and 200),
	CONSTRAINT "ventas_numeracion_segun_clase" CHECK (("cuentas_por_cobrar"."ventas"."clase" = 'control') = ("cuentas_por_cobrar"."ventas"."numeracion_id" is not null)),
	CONSTRAINT "ventas_numero_impreso_con_numeracion" CHECK (("cuentas_por_cobrar"."ventas"."numeracion_id" is null) = ("cuentas_por_cobrar"."ventas"."numero_impreso" is null)),
	CONSTRAINT "ventas_numero_impreso_formato" CHECK ("cuentas_por_cobrar"."ventas"."numero_impreso" is null or "cuentas_por_cobrar"."ventas"."numero_impreso" ~ '^[A-Z0-9]{2,6}-([0-9]{4}-)?[0-9]{6,}$'),
	CONSTRAINT "ventas_numero_impreso_es_el_numero" CHECK ("cuentas_por_cobrar"."ventas"."numero_impreso" is null or right("cuentas_por_cobrar"."ventas"."numero_impreso", greatest(6, length("cuentas_por_cobrar"."ventas"."numero"::text))) = lpad("cuentas_por_cobrar"."ventas"."numero"::text, greatest(6, length("cuentas_por_cobrar"."ventas"."numero"::text)), '0')),
	CONSTRAINT "ventas_numero_impreso_con_el_anio" CHECK ("cuentas_por_cobrar"."ventas"."numero_impreso" is null or "cuentas_por_cobrar"."ventas"."anio_de_numero" = 0 or "cuentas_por_cobrar"."ventas"."numero_impreso" like '%-' || "cuentas_por_cobrar"."ventas"."anio_de_numero" || '-%'),
	CONSTRAINT "ventas_estado_fiscal_valido" CHECK ("cuentas_por_cobrar"."ventas"."estado_fiscal" in ('no_aplica', 'por_certificar', 'en_contingencia', 'certificado', 'aceptado', 'transcrito', 'importado', 'rechazado')),
	CONSTRAINT "ventas_estado_fiscal_segun_clase" CHECK (("cuentas_por_cobrar"."ventas"."clase" = 'control') = ("cuentas_por_cobrar"."ventas"."estado_fiscal" = 'no_aplica')),
	CONSTRAINT "ventas_formal_con_certificacion" CHECK ("cuentas_por_cobrar"."ventas"."clase" <> 'formal' or ("cuentas_por_cobrar"."ventas"."estado_fiscal" in ('certificado', 'aceptado', 'transcrito', 'importado')) = ("cuentas_por_cobrar"."ventas"."certificacion_id" is not null)),
	CONSTRAINT "ventas_control_con_dte_externo" CHECK ("cuentas_por_cobrar"."ventas"."clase" <> 'control' or ("cuentas_por_cobrar"."ventas"."motivo_de_control" is not distinct from 'fel_externa') = ("cuentas_por_cobrar"."ventas"."certificacion_id" is not null)),
	CONSTRAINT "ventas_importada_con_lote" CHECK (("cuentas_por_cobrar"."ventas"."estado_fiscal" = 'importado') = ("cuentas_por_cobrar"."ventas"."importacion_id" is not null)),
	CONSTRAINT "ventas_estado_valido" CHECK ("cuentas_por_cobrar"."ventas"."estado" in ('vigente', 'anulada')),
	CONSTRAINT "ventas_fecha_de_anulacion_coherente" CHECK (("cuentas_por_cobrar"."ventas"."estado" = 'anulada') = ("cuentas_por_cobrar"."ventas"."fecha_de_anulacion" is not null)),
	CONSTRAINT "ventas_anulacion_completa" CHECK (("cuentas_por_cobrar"."ventas"."estado" = 'anulada') = (num_nonnulls("cuentas_por_cobrar"."ventas"."anulado_en", "cuentas_por_cobrar"."ventas"."anulado_por", "cuentas_por_cobrar"."ventas"."motivo_de_anulacion") = 3)),
	CONSTRAINT "ventas_motivo_de_anulacion_largo" CHECK ("cuentas_por_cobrar"."ventas"."motivo_de_anulacion" is null or char_length(btrim("cuentas_por_cobrar"."ventas"."motivo_de_anulacion")) between 1 and 300)
);
--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."ventas" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."accesos_a_cajas" ADD CONSTRAINT "accesos_a_cajas_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."accesos_a_cajas" ADD CONSTRAINT "accesos_a_cajas_caja_fk" FOREIGN KEY ("caja_id","empresa_id") REFERENCES "cuentas_por_cobrar"."cajas"("id","empresa_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."accesos_a_cajas" ADD CONSTRAINT "accesos_a_cajas_miembro_fk" FOREIGN KEY ("empresa_id","usuario_id") REFERENCES "core"."empresa_usuarios"("empresa_id","usuario_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."autorizaciones_de_caja" ADD CONSTRAINT "autorizaciones_de_caja_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."autorizaciones_de_caja" ADD CONSTRAINT "autorizaciones_de_caja_solicitada_por_usuarios_id_fk" FOREIGN KEY ("solicitada_por") REFERENCES "core"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."autorizaciones_de_caja" ADD CONSTRAINT "autorizaciones_de_caja_autorizada_por_usuarios_id_fk" FOREIGN KEY ("autorizada_por") REFERENCES "core"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."autorizaciones_de_caja" ADD CONSTRAINT "autorizaciones_de_caja_caja_fk" FOREIGN KEY ("caja_id","empresa_id") REFERENCES "cuentas_por_cobrar"."cajas"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."cajas" ADD CONSTRAINT "cajas_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."cajas" ADD CONSTRAINT "cajas_localidad_fk" FOREIGN KEY ("localidad_id","empresa_id") REFERENCES "empresas"."localidades"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."cajas" ADD CONSTRAINT "cajas_bodega_fk" FOREIGN KEY ("bodega_id","empresa_id") REFERENCES "inventarios"."bodegas"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."conceptos_de_caja" ADD CONSTRAINT "conceptos_de_caja_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."medios_de_pago" ADD CONSTRAINT "medios_de_pago_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."certificaciones_fel" ADD CONSTRAINT "certificaciones_fel_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."certificaciones_fel" ADD CONSTRAINT "certificaciones_fel_verificado_por_usuarios_id_fk" FOREIGN KEY ("verificado_por") REFERENCES "core"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."certificaciones_fel" ADD CONSTRAINT "certificaciones_fel_escrita_por_usuarios_id_fk" FOREIGN KEY ("escrita_por") REFERENCES "core"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."certificaciones_fel" ADD CONSTRAINT "certificaciones_fel_anulacion_registrada_por_usuarios_id_fk" FOREIGN KEY ("anulacion_registrada_por") REFERENCES "core"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."certificaciones_fel" ADD CONSTRAINT "certificaciones_fel_importacion_fk" FOREIGN KEY ("importacion_id","empresa_id") REFERENCES "cuentas_por_cobrar"."importaciones_de_ventas"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."certificaciones_fel" ADD CONSTRAINT "certificaciones_fel_documento_de_libro_fk" FOREIGN KEY ("documento_de_libro_id","empresa_id") REFERENCES "libro_de_ventas"."documentos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."certificaciones_fel" ADD CONSTRAINT "certificaciones_fel_pdf_fk" FOREIGN KEY ("pdf_archivo_id","empresa_id") REFERENCES "core"."archivos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."certificaciones_fel" ADD CONSTRAINT "certificaciones_fel_xml_fk" FOREIGN KEY ("xml_archivo_id","empresa_id") REFERENCES "core"."archivos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."certificaciones_fel" ADD CONSTRAINT "certificaciones_fel_anulacion_fk" FOREIGN KEY ("anulacion_archivo_id","empresa_id") REFERENCES "core"."archivos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."componentes_de_combo" ADD CONSTRAINT "componentes_de_combo_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."componentes_de_combo" ADD CONSTRAINT "componentes_de_combo_combo_fk" FOREIGN KEY ("combo_id","empresa_id") REFERENCES "cuentas_por_cobrar"."productos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."componentes_de_combo" ADD CONSTRAINT "componentes_de_combo_producto_fk" FOREIGN KEY ("producto_id","empresa_id") REFERENCES "cuentas_por_cobrar"."productos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."menus_del_dia" ADD CONSTRAINT "menus_del_dia_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."renglones_de_menu" ADD CONSTRAINT "renglones_de_menu_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."renglones_de_menu" ADD CONSTRAINT "renglones_de_menu_menu_fk" FOREIGN KEY ("menu_id","empresa_id") REFERENCES "cuentas_por_cobrar"."menus_del_dia"("id","empresa_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."renglones_de_menu" ADD CONSTRAINT "renglones_de_menu_producto_fk" FOREIGN KEY ("producto_id","empresa_id") REFERENCES "cuentas_por_cobrar"."productos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."formas_de_venta" ADD CONSTRAINT "formas_de_venta_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."formas_de_venta" ADD CONSTRAINT "formas_de_venta_localidad_fk" FOREIGN KEY ("localidad_id","empresa_id") REFERENCES "empresas"."localidades"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."formas_por_caja" ADD CONSTRAINT "formas_por_caja_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."formas_por_caja" ADD CONSTRAINT "formas_por_caja_forma_fk" FOREIGN KEY ("forma_id","empresa_id") REFERENCES "cuentas_por_cobrar"."formas_de_venta"("id","empresa_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."formas_por_caja" ADD CONSTRAINT "formas_por_caja_caja_fk" FOREIGN KEY ("caja_id","empresa_id") REFERENCES "cuentas_por_cobrar"."cajas"("id","empresa_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."formas_por_usuario" ADD CONSTRAINT "formas_por_usuario_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."formas_por_usuario" ADD CONSTRAINT "formas_por_usuario_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "core"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."formas_por_usuario" ADD CONSTRAINT "formas_por_usuario_forma_fk" FOREIGN KEY ("forma_id","empresa_id") REFERENCES "cuentas_por_cobrar"."formas_de_venta"("id","empresa_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."funciones_de_empresa" ADD CONSTRAINT "funciones_de_empresa_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."inventarios_periodicos" ADD CONSTRAINT "inventarios_periodicos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."inventarios_periodicos" ADD CONSTRAINT "inventarios_periodicos_contado_por_usuarios_id_fk" FOREIGN KEY ("contado_por") REFERENCES "core"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."inventarios_periodicos" ADD CONSTRAINT "inventarios_periodicos_autorizado_por_usuarios_id_fk" FOREIGN KEY ("autorizado_por") REFERENCES "core"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."inventarios_periodicos" ADD CONSTRAINT "inventarios_periodicos_detalle_fk" FOREIGN KEY ("detalle_archivo_id","empresa_id") REFERENCES "core"."archivos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."importaciones_de_ventas" ADD CONSTRAINT "importaciones_de_ventas_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."importaciones_de_ventas" ADD CONSTRAINT "importaciones_de_ventas_archivo_fk" FOREIGN KEY ("archivo_id","empresa_id") REFERENCES "core"."archivos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."lineas_de_venta" ADD CONSTRAINT "lineas_de_venta_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."lineas_de_venta" ADD CONSTRAINT "lineas_de_venta_descuento_dado_por_usuarios_id_fk" FOREIGN KEY ("descuento_dado_por") REFERENCES "core"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."lineas_de_venta" ADD CONSTRAINT "lineas_de_venta_venta_fk" FOREIGN KEY ("venta_id","caja_id","empresa_id") REFERENCES "cuentas_por_cobrar"."ventas"("id","caja_id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."lineas_de_venta" ADD CONSTRAINT "lineas_de_venta_producto_fk" FOREIGN KEY ("producto_id","empresa_id") REFERENCES "cuentas_por_cobrar"."productos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."lineas_de_venta" ADD CONSTRAINT "lineas_de_venta_articulo_fk" FOREIGN KEY ("articulo_id","empresa_id") REFERENCES "inventarios"."articulos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."lineas_de_venta" ADD CONSTRAINT "lineas_de_venta_concepto_de_ingreso_fk" FOREIGN KEY ("concepto_de_ingreso_id","empresa_id") REFERENCES "libro_de_ventas"."conceptos_de_ingreso"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."lineas_de_venta" ADD CONSTRAINT "lineas_de_venta_combo_fk" FOREIGN KEY ("linea_de_combo_id","empresa_id") REFERENCES "cuentas_por_cobrar"."lineas_de_venta"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."movimientos_de_caja" ADD CONSTRAINT "movimientos_de_caja_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."movimientos_de_caja" ADD CONSTRAINT "movimientos_de_caja_confirmado_por_usuarios_id_fk" FOREIGN KEY ("confirmado_por") REFERENCES "core"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."movimientos_de_caja" ADD CONSTRAINT "movimientos_de_caja_turno_fk" FOREIGN KEY ("turno_id","caja_id","empresa_id") REFERENCES "cuentas_por_cobrar"."turnos"("id","caja_id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."movimientos_de_caja" ADD CONSTRAINT "movimientos_de_caja_autorizacion_fk" FOREIGN KEY ("autorizacion_id","empresa_id") REFERENCES "cuentas_por_cobrar"."autorizaciones_de_caja"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."movimientos_de_caja" ADD CONSTRAINT "movimientos_de_caja_medio_fk" FOREIGN KEY ("medio_id","empresa_id") REFERENCES "cuentas_por_cobrar"."medios_de_pago"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."movimientos_de_caja" ADD CONSTRAINT "movimientos_de_caja_concepto_fk" FOREIGN KEY ("concepto_id","empresa_id") REFERENCES "cuentas_por_cobrar"."conceptos_de_caja"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."movimientos_de_caja" ADD CONSTRAINT "movimientos_de_caja_foto_fk" FOREIGN KEY ("foto_archivo_id","empresa_id") REFERENCES "core"."archivos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."movimientos_de_caja" ADD CONSTRAINT "movimientos_de_caja_movimiento_de_banco_fk" FOREIGN KEY ("movimiento_de_banco_id","empresa_id") REFERENCES "bancos"."movimientos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."movimientos_de_caja" ADD CONSTRAINT "movimientos_de_caja_documento_de_inventario_fk" FOREIGN KEY ("documento_de_inventario_id","empresa_id") REFERENCES "inventarios"."documentos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."movimientos_de_caja" ADD CONSTRAINT "movimientos_de_caja_relacionado_fk" FOREIGN KEY ("movimiento_relacionado_id","empresa_id") REFERENCES "cuentas_por_cobrar"."movimientos_de_caja"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."numeraciones_de_control" ADD CONSTRAINT "numeraciones_de_control_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."numeraciones_de_control" ADD CONSTRAINT "numeraciones_de_control_forma_fk" FOREIGN KEY ("forma_id","empresa_id","clase_de_forma") REFERENCES "cuentas_por_cobrar"."formas_de_venta"("id","empresa_id","clase") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."numeraciones_de_control" ADD CONSTRAINT "numeraciones_de_control_caja_fk" FOREIGN KEY ("caja_id","empresa_id") REFERENCES "cuentas_por_cobrar"."cajas"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."pagos_de_venta" ADD CONSTRAINT "pagos_de_venta_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."pagos_de_venta" ADD CONSTRAINT "pagos_de_venta_venta_fk" FOREIGN KEY ("venta_id","caja_id","empresa_id") REFERENCES "cuentas_por_cobrar"."ventas"("id","caja_id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."pagos_de_venta" ADD CONSTRAINT "pagos_de_venta_turno_fk" FOREIGN KEY ("turno_id","caja_id","empresa_id") REFERENCES "cuentas_por_cobrar"."turnos"("id","caja_id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."pagos_de_venta" ADD CONSTRAINT "pagos_de_venta_caja_fk" FOREIGN KEY ("caja_id","empresa_id","clase_de_caja") REFERENCES "cuentas_por_cobrar"."cajas"("id","empresa_id","clase") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."pagos_de_venta" ADD CONSTRAINT "pagos_de_venta_medio_fk" FOREIGN KEY ("medio_id","empresa_id") REFERENCES "cuentas_por_cobrar"."medios_de_pago"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."productos" ADD CONSTRAINT "productos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."productos" ADD CONSTRAINT "productos_articulo_fk" FOREIGN KEY ("articulo_id","empresa_id") REFERENCES "inventarios"."articulos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."productos" ADD CONSTRAINT "productos_concepto_de_ingreso_fk" FOREIGN KEY ("concepto_de_ingreso_id","empresa_id") REFERENCES "libro_de_ventas"."conceptos_de_ingreso"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."productos" ADD CONSTRAINT "productos_foto_fk" FOREIGN KEY ("foto_archivo_id","empresa_id") REFERENCES "core"."archivos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."arqueos" ADD CONSTRAINT "arqueos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."arqueos" ADD CONSTRAINT "arqueos_arqueado_por_usuarios_id_fk" FOREIGN KEY ("arqueado_por") REFERENCES "core"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."arqueos" ADD CONSTRAINT "arqueos_turno_fk" FOREIGN KEY ("turno_id","caja_id","empresa_id") REFERENCES "cuentas_por_cobrar"."turnos"("id","caja_id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."turnos" ADD CONSTRAINT "turnos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."turnos" ADD CONSTRAINT "turnos_responsable_id_usuarios_id_fk" FOREIGN KEY ("responsable_id") REFERENCES "core"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."turnos" ADD CONSTRAINT "turnos_caja_fk" FOREIGN KEY ("caja_id","empresa_id","clase_de_caja") REFERENCES "cuentas_por_cobrar"."cajas"("id","empresa_id","clase") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."ventas" ADD CONSTRAINT "ventas_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "core"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."ventas" ADD CONSTRAINT "ventas_moneda_monedas_codigo_fk" FOREIGN KEY ("moneda") REFERENCES "core"."monedas"("codigo") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."ventas" ADD CONSTRAINT "ventas_vendida_por_usuarios_id_fk" FOREIGN KEY ("vendida_por") REFERENCES "core"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."ventas" ADD CONSTRAINT "ventas_turno_fk" FOREIGN KEY ("turno_id","caja_id","empresa_id") REFERENCES "cuentas_por_cobrar"."turnos"("id","caja_id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."ventas" ADD CONSTRAINT "ventas_caja_fk" FOREIGN KEY ("caja_id","empresa_id","clase_de_caja") REFERENCES "cuentas_por_cobrar"."cajas"("id","empresa_id","clase") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."ventas" ADD CONSTRAINT "ventas_forma_fk" FOREIGN KEY ("forma_id","empresa_id","clase") REFERENCES "cuentas_por_cobrar"."formas_de_venta"("id","empresa_id","clase") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."ventas" ADD CONSTRAINT "ventas_numeracion_fk" FOREIGN KEY ("numeracion_id","empresa_id","forma_id") REFERENCES "cuentas_por_cobrar"."numeraciones_de_control"("id","empresa_id","forma_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."ventas" ADD CONSTRAINT "ventas_cuenta_fk" FOREIGN KEY ("empresa_id","cuenta_id") REFERENCES "core"."empresas"("id","cuenta_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."ventas" ADD CONSTRAINT "ventas_cliente_fk" FOREIGN KEY ("cliente_id","cuenta_id") REFERENCES "terceros"."clientes"("id","cuenta_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."ventas" ADD CONSTRAINT "ventas_certificacion_fk" FOREIGN KEY ("certificacion_id","empresa_id","origen_de_certificacion","medio_de_certificacion") REFERENCES "cuentas_por_cobrar"."certificaciones_fel"("id","empresa_id","origen","medio") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."ventas" ADD CONSTRAINT "ventas_importacion_fk" FOREIGN KEY ("importacion_id","empresa_id") REFERENCES "cuentas_por_cobrar"."importaciones_de_ventas"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."ventas" ADD CONSTRAINT "ventas_autorizacion_de_anulacion_fk" FOREIGN KEY ("autorizacion_de_anulacion_id","empresa_id") REFERENCES "cuentas_por_cobrar"."autorizaciones_de_caja"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."ventas" ADD CONSTRAINT "ventas_documento_de_inventario_fk" FOREIGN KEY ("documento_de_inventario_id","empresa_id") REFERENCES "inventarios"."documentos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "accesos_a_cajas_caja_idx" ON "cuentas_por_cobrar"."accesos_a_cajas" USING btree ("caja_id");--> statement-breakpoint
CREATE INDEX "autorizaciones_de_caja_caja_idx" ON "cuentas_por_cobrar"."autorizaciones_de_caja" USING btree ("caja_id","creado_en");--> statement-breakpoint
CREATE INDEX "autorizaciones_de_caja_autorizada_por_idx" ON "cuentas_por_cobrar"."autorizaciones_de_caja" USING btree ("autorizada_por");--> statement-breakpoint
CREATE INDEX "autorizaciones_de_caja_autoaprobadas_idx" ON "cuentas_por_cobrar"."autorizaciones_de_caja" USING btree ("empresa_id","autoaprobada","creado_en");--> statement-breakpoint
CREATE UNIQUE INDEX "cajas_nombre_unico" ON "cuentas_por_cobrar"."cajas" USING btree ("empresa_id",core.nombre_normalizado("nombre"));--> statement-breakpoint
CREATE UNIQUE INDEX "cajas_directa_unica" ON "cuentas_por_cobrar"."cajas" USING btree ("empresa_id") WHERE "cuentas_por_cobrar"."cajas"."clase" = 'directa';--> statement-breakpoint
CREATE INDEX "cajas_localidad_idx" ON "cuentas_por_cobrar"."cajas" USING btree ("localidad_id") WHERE "cuentas_por_cobrar"."cajas"."localidad_id" is not null;--> statement-breakpoint
CREATE INDEX "cajas_bodega_idx" ON "cuentas_por_cobrar"."cajas" USING btree ("bodega_id") WHERE "cuentas_por_cobrar"."cajas"."bodega_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "conceptos_de_caja_nombre_unico" ON "cuentas_por_cobrar"."conceptos_de_caja" USING btree ("empresa_id",core.nombre_normalizado("nombre"));--> statement-breakpoint
CREATE UNIQUE INDEX "medios_de_pago_nombre_unico" ON "cuentas_por_cobrar"."medios_de_pago" USING btree ("empresa_id",core.nombre_normalizado("nombre"));--> statement-breakpoint
CREATE UNIQUE INDEX "medios_de_pago_clave_unica" ON "cuentas_por_cobrar"."medios_de_pago" USING btree ("empresa_id","clave_de_sistema") WHERE "cuentas_por_cobrar"."medios_de_pago"."clave_de_sistema" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "certificaciones_fel_pdf_unico" ON "cuentas_por_cobrar"."certificaciones_fel" USING btree ("pdf_archivo_id") WHERE "cuentas_por_cobrar"."certificaciones_fel"."pdf_archivo_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "certificaciones_fel_xml_unico" ON "cuentas_por_cobrar"."certificaciones_fel" USING btree ("xml_archivo_id") WHERE "cuentas_por_cobrar"."certificaciones_fel"."xml_archivo_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "certificaciones_fel_anulacion_unica" ON "cuentas_por_cobrar"."certificaciones_fel" USING btree ("anulacion_archivo_id") WHERE "cuentas_por_cobrar"."certificaciones_fel"."anulacion_archivo_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "certificaciones_fel_documento_de_libro_unico" ON "cuentas_por_cobrar"."certificaciones_fel" USING btree ("documento_de_libro_id") WHERE "cuentas_por_cobrar"."certificaciones_fel"."documento_de_libro_id" is not null;--> statement-breakpoint
CREATE INDEX "certificaciones_fel_por_verificar_idx" ON "cuentas_por_cobrar"."certificaciones_fel" USING btree ("empresa_id","verificacion") WHERE "cuentas_por_cobrar"."certificaciones_fel"."verificacion" <> 'verificado';--> statement-breakpoint
CREATE INDEX "certificaciones_fel_estado_sat_idx" ON "cuentas_por_cobrar"."certificaciones_fel" USING btree ("empresa_id","estado_sat","fecha_de_emision");--> statement-breakpoint
CREATE INDEX "certificaciones_fel_emision_idx" ON "cuentas_por_cobrar"."certificaciones_fel" USING btree ("empresa_id","fecha_de_emision");--> statement-breakpoint
CREATE INDEX "certificaciones_fel_importacion_idx" ON "cuentas_por_cobrar"."certificaciones_fel" USING btree ("importacion_id") WHERE "cuentas_por_cobrar"."certificaciones_fel"."importacion_id" is not null;--> statement-breakpoint
CREATE INDEX "certificaciones_fel_verificado_por_idx" ON "cuentas_por_cobrar"."certificaciones_fel" USING btree ("verificado_por") WHERE "cuentas_por_cobrar"."certificaciones_fel"."verificado_por" is not null;--> statement-breakpoint
CREATE INDEX "componentes_de_combo_producto_idx" ON "cuentas_por_cobrar"."componentes_de_combo" USING btree ("producto_id");--> statement-breakpoint
CREATE INDEX "renglones_de_menu_producto_idx" ON "cuentas_por_cobrar"."renglones_de_menu" USING btree ("producto_id");--> statement-breakpoint
CREATE UNIQUE INDEX "formas_de_venta_nombre_unico" ON "cuentas_por_cobrar"."formas_de_venta" USING btree ("empresa_id",core.nombre_normalizado("nombre"));--> statement-breakpoint
CREATE INDEX "formas_de_venta_activa_idx" ON "cuentas_por_cobrar"."formas_de_venta" USING btree ("empresa_id","activa");--> statement-breakpoint
CREATE INDEX "formas_de_venta_localidad_idx" ON "cuentas_por_cobrar"."formas_de_venta" USING btree ("localidad_id") WHERE "cuentas_por_cobrar"."formas_de_venta"."localidad_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "formas_por_caja_predeterminada_unica" ON "cuentas_por_cobrar"."formas_por_caja" USING btree ("caja_id") WHERE "cuentas_por_cobrar"."formas_por_caja"."predeterminada";--> statement-breakpoint
CREATE INDEX "formas_por_caja_caja_idx" ON "cuentas_por_cobrar"."formas_por_caja" USING btree ("caja_id");--> statement-breakpoint
CREATE INDEX "formas_por_usuario_usuario_idx" ON "cuentas_por_cobrar"."formas_por_usuario" USING btree ("usuario_id");--> statement-breakpoint
CREATE UNIQUE INDEX "inventarios_periodicos_fecha_tipo_unico" ON "cuentas_por_cobrar"."inventarios_periodicos" USING btree ("empresa_id","fecha","tipo") WHERE "cuentas_por_cobrar"."inventarios_periodicos"."estado" = 'vigente';--> statement-breakpoint
CREATE INDEX "inventarios_periodicos_detalle_idx" ON "cuentas_por_cobrar"."inventarios_periodicos" USING btree ("detalle_archivo_id") WHERE "cuentas_por_cobrar"."inventarios_periodicos"."detalle_archivo_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "importaciones_de_ventas_archivo_unico" ON "cuentas_por_cobrar"."importaciones_de_ventas" USING btree ("archivo_id") WHERE "cuentas_por_cobrar"."importaciones_de_ventas"."archivo_id" is not null;--> statement-breakpoint
CREATE INDEX "importaciones_de_ventas_creado_idx" ON "cuentas_por_cobrar"."importaciones_de_ventas" USING btree ("empresa_id","creado_en");--> statement-breakpoint
CREATE INDEX "lineas_de_venta_producto_idx" ON "cuentas_por_cobrar"."lineas_de_venta" USING btree ("producto_id");--> statement-breakpoint
CREATE INDEX "lineas_de_venta_pendientes_idx" ON "cuentas_por_cobrar"."lineas_de_venta" USING btree ("empresa_id","estado_de_descarga") WHERE "cuentas_por_cobrar"."lineas_de_venta"."estado_de_descarga" = 'pendiente';--> statement-breakpoint
CREATE INDEX "lineas_de_venta_articulo_idx" ON "cuentas_por_cobrar"."lineas_de_venta" USING btree ("articulo_id") WHERE "cuentas_por_cobrar"."lineas_de_venta"."articulo_id" is not null;--> statement-breakpoint
CREATE INDEX "lineas_de_venta_concepto_de_ingreso_idx" ON "cuentas_por_cobrar"."lineas_de_venta" USING btree ("concepto_de_ingreso_id") WHERE "cuentas_por_cobrar"."lineas_de_venta"."concepto_de_ingreso_id" is not null;--> statement-breakpoint
CREATE INDEX "lineas_de_venta_combo_idx" ON "cuentas_por_cobrar"."lineas_de_venta" USING btree ("linea_de_combo_id") WHERE "cuentas_por_cobrar"."lineas_de_venta"."linea_de_combo_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "movimientos_de_caja_idempotencia_unica" ON "cuentas_por_cobrar"."movimientos_de_caja" USING btree ("empresa_id","clave_de_idempotencia") WHERE "cuentas_por_cobrar"."movimientos_de_caja"."clave_de_idempotencia" is not null;--> statement-breakpoint
CREATE INDEX "movimientos_de_caja_turno_tipo_idx" ON "cuentas_por_cobrar"."movimientos_de_caja" USING btree ("turno_id","tipo");--> statement-breakpoint
CREATE INDEX "movimientos_de_caja_creado_idx" ON "cuentas_por_cobrar"."movimientos_de_caja" USING btree ("empresa_id","creado_en");--> statement-breakpoint
CREATE INDEX "movimientos_de_caja_en_transito_idx" ON "cuentas_por_cobrar"."movimientos_de_caja" USING btree ("empresa_id","confirmacion","creado_en") WHERE "cuentas_por_cobrar"."movimientos_de_caja"."confirmacion" = 'en_transito';--> statement-breakpoint
CREATE INDEX "movimientos_de_caja_medio_idx" ON "cuentas_por_cobrar"."movimientos_de_caja" USING btree ("medio_id") WHERE "cuentas_por_cobrar"."movimientos_de_caja"."medio_id" is not null;--> statement-breakpoint
CREATE INDEX "movimientos_de_caja_concepto_idx" ON "cuentas_por_cobrar"."movimientos_de_caja" USING btree ("concepto_id") WHERE "cuentas_por_cobrar"."movimientos_de_caja"."concepto_id" is not null;--> statement-breakpoint
CREATE INDEX "movimientos_de_caja_autorizacion_idx" ON "cuentas_por_cobrar"."movimientos_de_caja" USING btree ("autorizacion_id") WHERE "cuentas_por_cobrar"."movimientos_de_caja"."autorizacion_id" is not null;--> statement-breakpoint
CREATE INDEX "movimientos_de_caja_foto_idx" ON "cuentas_por_cobrar"."movimientos_de_caja" USING btree ("foto_archivo_id") WHERE "cuentas_por_cobrar"."movimientos_de_caja"."foto_archivo_id" is not null;--> statement-breakpoint
CREATE INDEX "movimientos_de_caja_movimiento_de_banco_idx" ON "cuentas_por_cobrar"."movimientos_de_caja" USING btree ("movimiento_de_banco_id") WHERE "cuentas_por_cobrar"."movimientos_de_caja"."movimiento_de_banco_id" is not null;--> statement-breakpoint
CREATE INDEX "movimientos_de_caja_documento_de_inventario_idx" ON "cuentas_por_cobrar"."movimientos_de_caja" USING btree ("documento_de_inventario_id") WHERE "cuentas_por_cobrar"."movimientos_de_caja"."documento_de_inventario_id" is not null;--> statement-breakpoint
CREATE INDEX "movimientos_de_caja_relacionado_idx" ON "cuentas_por_cobrar"."movimientos_de_caja" USING btree ("movimiento_relacionado_id") WHERE "cuentas_por_cobrar"."movimientos_de_caja"."movimiento_relacionado_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "numeraciones_de_control_nombre_unico" ON "cuentas_por_cobrar"."numeraciones_de_control" USING btree ("empresa_id",core.nombre_normalizado("nombre"));--> statement-breakpoint
CREATE UNIQUE INDEX "numeraciones_una_activa" ON "cuentas_por_cobrar"."numeraciones_de_control" USING btree ("empresa_id","documento",coalesce("forma_id", '00000000-0000-0000-0000-000000000000'::uuid),coalesce("caja_id", '00000000-0000-0000-0000-000000000000'::uuid)) WHERE "cuentas_por_cobrar"."numeraciones_de_control"."activa";--> statement-breakpoint
CREATE INDEX "numeraciones_de_control_activa_idx" ON "cuentas_por_cobrar"."numeraciones_de_control" USING btree ("empresa_id","activa");--> statement-breakpoint
CREATE INDEX "numeraciones_de_control_forma_idx" ON "cuentas_por_cobrar"."numeraciones_de_control" USING btree ("forma_id");--> statement-breakpoint
CREATE INDEX "numeraciones_de_control_caja_idx" ON "cuentas_por_cobrar"."numeraciones_de_control" USING btree ("caja_id") WHERE "cuentas_por_cobrar"."numeraciones_de_control"."caja_id" is not null;--> statement-breakpoint
CREATE INDEX "pagos_de_venta_venta_idx" ON "cuentas_por_cobrar"."pagos_de_venta" USING btree ("venta_id");--> statement-breakpoint
CREATE INDEX "pagos_de_venta_turno_medio_idx" ON "cuentas_por_cobrar"."pagos_de_venta" USING btree ("turno_id","medio_id") WHERE "cuentas_por_cobrar"."pagos_de_venta"."vigente";--> statement-breakpoint
CREATE INDEX "pagos_de_venta_medio_idx" ON "cuentas_por_cobrar"."pagos_de_venta" USING btree ("medio_id");--> statement-breakpoint
CREATE UNIQUE INDEX "productos_nombre_unico" ON "cuentas_por_cobrar"."productos" USING btree ("empresa_id",core.nombre_normalizado("nombre"));--> statement-breakpoint
CREATE UNIQUE INDEX "productos_codigo_unico" ON "cuentas_por_cobrar"."productos" USING btree ("empresa_id","codigo") WHERE "cuentas_por_cobrar"."productos"."codigo" is not null;--> statement-breakpoint
CREATE INDEX "productos_nombre_trgm_idx" ON "cuentas_por_cobrar"."productos" USING gin ("nombre" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "productos_articulo_idx" ON "cuentas_por_cobrar"."productos" USING btree ("articulo_id") WHERE "cuentas_por_cobrar"."productos"."articulo_id" is not null;--> statement-breakpoint
CREATE INDEX "productos_concepto_de_ingreso_idx" ON "cuentas_por_cobrar"."productos" USING btree ("concepto_de_ingreso_id") WHERE "cuentas_por_cobrar"."productos"."concepto_de_ingreso_id" is not null;--> statement-breakpoint
CREATE INDEX "productos_foto_idx" ON "cuentas_por_cobrar"."productos" USING btree ("foto_archivo_id") WHERE "cuentas_por_cobrar"."productos"."foto_archivo_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "arqueos_un_cierre_vigente" ON "cuentas_por_cobrar"."arqueos" USING btree ("turno_id") WHERE "cuentas_por_cobrar"."arqueos"."clase" = 'de_cierre' and "cuentas_por_cobrar"."arqueos"."estado" = 'vigente';--> statement-breakpoint
CREATE INDEX "arqueos_turno_idx" ON "cuentas_por_cobrar"."arqueos" USING btree ("turno_id");--> statement-breakpoint
CREATE UNIQUE INDEX "turnos_uno_abierto" ON "cuentas_por_cobrar"."turnos" USING btree ("caja_id") WHERE "cuentas_por_cobrar"."turnos"."estado" = 'abierto';--> statement-breakpoint
CREATE INDEX "turnos_fecha_idx" ON "cuentas_por_cobrar"."turnos" USING btree ("empresa_id","fecha_de_operacion");--> statement-breakpoint
CREATE INDEX "turnos_caja_idx" ON "cuentas_por_cobrar"."turnos" USING btree ("caja_id");--> statement-breakpoint
CREATE UNIQUE INDEX "ventas_numero_con_numeracion_unico" ON "cuentas_por_cobrar"."ventas" USING btree ("empresa_id","numeracion_id","anio_de_numero","numero") WHERE "cuentas_por_cobrar"."ventas"."numeracion_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "ventas_referencia_interna_unica" ON "cuentas_por_cobrar"."ventas" USING btree ("empresa_id","anio_de_numero","numero") WHERE "cuentas_por_cobrar"."ventas"."numeracion_id" is null;--> statement-breakpoint
CREATE INDEX "ventas_fecha_clase_idx" ON "cuentas_por_cobrar"."ventas" USING btree ("empresa_id","fecha","clase");--> statement-breakpoint
CREATE INDEX "ventas_turno_idx" ON "cuentas_por_cobrar"."ventas" USING btree ("turno_id");--> statement-breakpoint
CREATE INDEX "ventas_cliente_idx" ON "cuentas_por_cobrar"."ventas" USING btree ("empresa_id","cliente_id","fecha");--> statement-breakpoint
CREATE INDEX "ventas_por_certificar_idx" ON "cuentas_por_cobrar"."ventas" USING btree ("empresa_id","estado_fiscal") WHERE "cuentas_por_cobrar"."ventas"."estado_fiscal" in ('por_certificar', 'en_contingencia', 'rechazado');--> statement-breakpoint
CREATE INDEX "ventas_entrega_pendiente_idx" ON "cuentas_por_cobrar"."ventas" USING btree ("empresa_id","entrega") WHERE "cuentas_por_cobrar"."ventas"."entrega" = 'pendiente';--> statement-breakpoint
CREATE INDEX "ventas_motivo_de_control_idx" ON "cuentas_por_cobrar"."ventas" USING btree ("empresa_id","motivo_de_control","fecha") WHERE "cuentas_por_cobrar"."ventas"."clase" = 'control';--> statement-breakpoint
CREATE INDEX "ventas_numeracion_idx" ON "cuentas_por_cobrar"."ventas" USING btree ("numeracion_id");--> statement-breakpoint
CREATE INDEX "ventas_numero_impreso_idx" ON "cuentas_por_cobrar"."ventas" USING btree ("empresa_id","numero_impreso") WHERE "cuentas_por_cobrar"."ventas"."numero_impreso" is not null;--> statement-breakpoint
CREATE INDEX "ventas_forma_idx" ON "cuentas_por_cobrar"."ventas" USING btree ("forma_id");--> statement-breakpoint
CREATE INDEX "ventas_importacion_idx" ON "cuentas_por_cobrar"."ventas" USING btree ("importacion_id") WHERE "cuentas_por_cobrar"."ventas"."importacion_id" is not null;--> statement-breakpoint
CREATE INDEX "ventas_autorizacion_de_anulacion_idx" ON "cuentas_por_cobrar"."ventas" USING btree ("autorizacion_de_anulacion_id") WHERE "cuentas_por_cobrar"."ventas"."autorizacion_de_anulacion_id" is not null;--> statement-breakpoint
CREATE INDEX "ventas_documento_de_inventario_idx" ON "cuentas_por_cobrar"."ventas" USING btree ("documento_de_inventario_id") WHERE "cuentas_por_cobrar"."ventas"."documento_de_inventario_id" is not null;--> statement-breakpoint
CREATE INDEX "ventas_vendida_por_idx" ON "cuentas_por_cobrar"."ventas" USING btree ("vendida_por");--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cuentas_por_cobrar"."accesos_a_cajas" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "asignar_para_asignar" ON "cuentas_por_cobrar"."accesos_a_cajas" AS RESTRICTIVE FOR INSERT TO "arrancar_app" WITH CHECK ('cuentas-por-cobrar.cajas' = any (string_to_array((select current_setting('app.alcance_para_asignar', true)), ',')));--> statement-breakpoint
CREATE POLICY "cambiar_para_asignar" ON "cuentas_por_cobrar"."accesos_a_cajas" AS RESTRICTIVE FOR UPDATE TO "arrancar_app" USING ('cuentas-por-cobrar.cajas' = any (string_to_array((select current_setting('app.alcance_para_asignar', true)), ','))) WITH CHECK ('cuentas-por-cobrar.cajas' = any (string_to_array((select current_setting('app.alcance_para_asignar', true)), ',')));--> statement-breakpoint
CREATE POLICY "quitar_para_asignar" ON "cuentas_por_cobrar"."accesos_a_cajas" AS RESTRICTIVE FOR DELETE TO "arrancar_app" USING ('cuentas-por-cobrar.cajas' = any (string_to_array((select current_setting('app.alcance_para_asignar', true)), ',')));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cuentas_por_cobrar"."autorizaciones_de_caja" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_cuentas_por_cobrar_cajas" ON "cuentas_por_cobrar"."autorizaciones_de_caja" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('cuentas-por-cobrar.cajas' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or caja_id in (
      select a.caja_id from cuentas_por_cobrar.accesos_a_cajas a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) WITH CHECK ('cuentas-por-cobrar.cajas' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or caja_id in (
      select a.caja_id from cuentas_por_cobrar.accesos_a_cajas a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    ));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cuentas_por_cobrar"."cajas" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_ver" ON "cuentas_por_cobrar"."cajas" AS RESTRICTIVE FOR SELECT TO "arrancar_app" USING ('cuentas-por-cobrar.cajas' = any (string_to_array((select current_setting('app.alcance_para_asignar', true)), ',')) or 'cuentas-por-cobrar.cajas' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or id in (
      select a.caja_id from cuentas_por_cobrar.accesos_a_cajas a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    ) or (clase = 'directa'));--> statement-breakpoint
CREATE POLICY "alcance_cambiar" ON "cuentas_por_cobrar"."cajas" AS RESTRICTIVE FOR UPDATE TO "arrancar_app" USING ('cuentas-por-cobrar.cajas' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or id in (
      select a.caja_id from cuentas_por_cobrar.accesos_a_cajas a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) WITH CHECK ('cuentas-por-cobrar.cajas' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or id in (
      select a.caja_id from cuentas_por_cobrar.accesos_a_cajas a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    ));--> statement-breakpoint
CREATE POLICY "alcance_eliminar" ON "cuentas_por_cobrar"."cajas" AS RESTRICTIVE FOR DELETE TO "arrancar_app" USING ('cuentas-por-cobrar.cajas' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or id in (
      select a.caja_id from cuentas_por_cobrar.accesos_a_cajas a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    ));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cuentas_por_cobrar"."conceptos_de_caja" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cuentas_por_cobrar"."medios_de_pago" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cuentas_por_cobrar"."certificaciones_fel" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cuentas_por_cobrar"."componentes_de_combo" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cuentas_por_cobrar"."menus_del_dia" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cuentas_por_cobrar"."renglones_de_menu" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cuentas_por_cobrar"."formas_de_venta" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cuentas_por_cobrar"."formas_por_caja" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cuentas_por_cobrar"."formas_por_usuario" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cuentas_por_cobrar"."funciones_de_empresa" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cuentas_por_cobrar"."inventarios_periodicos" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cuentas_por_cobrar"."importaciones_de_ventas" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cuentas_por_cobrar"."lineas_de_venta" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_cuentas_por_cobrar_cajas" ON "cuentas_por_cobrar"."lineas_de_venta" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING (('cuentas-por-cobrar.cajas' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or caja_id in (
      select a.caja_id from cuentas_por_cobrar.accesos_a_cajas a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) or (caja_id in (select c.id from cuentas_por_cobrar.cajas c where c.clase = 'directa') and creado_por = (select nullif(current_setting('app.usuario_id', true), '')::uuid))) WITH CHECK (('cuentas-por-cobrar.cajas' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or caja_id in (
      select a.caja_id from cuentas_por_cobrar.accesos_a_cajas a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) or (caja_id in (select c.id from cuentas_por_cobrar.cajas c where c.clase = 'directa') and creado_por = (select nullif(current_setting('app.usuario_id', true), '')::uuid)));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cuentas_por_cobrar"."movimientos_de_caja" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_cuentas_por_cobrar_cajas" ON "cuentas_por_cobrar"."movimientos_de_caja" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('cuentas-por-cobrar.cajas' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or caja_id in (
      select a.caja_id from cuentas_por_cobrar.accesos_a_cajas a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) WITH CHECK ('cuentas-por-cobrar.cajas' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or caja_id in (
      select a.caja_id from cuentas_por_cobrar.accesos_a_cajas a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    ));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cuentas_por_cobrar"."numeraciones_de_control" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cuentas_por_cobrar"."pagos_de_venta" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_cuentas_por_cobrar_cajas" ON "cuentas_por_cobrar"."pagos_de_venta" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING (('cuentas-por-cobrar.cajas' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or caja_id in (
      select a.caja_id from cuentas_por_cobrar.accesos_a_cajas a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) or (clase_de_caja = 'directa' and creado_por = (select nullif(current_setting('app.usuario_id', true), '')::uuid))) WITH CHECK (('cuentas-por-cobrar.cajas' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or caja_id in (
      select a.caja_id from cuentas_por_cobrar.accesos_a_cajas a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) or (clase_de_caja = 'directa' and creado_por = (select nullif(current_setting('app.usuario_id', true), '')::uuid)));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cuentas_por_cobrar"."productos" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cuentas_por_cobrar"."arqueos" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_cuentas_por_cobrar_cajas" ON "cuentas_por_cobrar"."arqueos" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('cuentas-por-cobrar.cajas' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or caja_id in (
      select a.caja_id from cuentas_por_cobrar.accesos_a_cajas a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) WITH CHECK ('cuentas-por-cobrar.cajas' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or caja_id in (
      select a.caja_id from cuentas_por_cobrar.accesos_a_cajas a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    ));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cuentas_por_cobrar"."turnos" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_cuentas_por_cobrar_cajas" ON "cuentas_por_cobrar"."turnos" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING ('cuentas-por-cobrar.cajas' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or caja_id in (
      select a.caja_id from cuentas_por_cobrar.accesos_a_cajas a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) WITH CHECK ('cuentas-por-cobrar.cajas' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or caja_id in (
      select a.caja_id from cuentas_por_cobrar.accesos_a_cajas a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    ));--> statement-breakpoint
CREATE POLICY "aislamiento_por_empresa" ON "cuentas_por_cobrar"."ventas" AS PERMISSIVE FOR ALL TO "arrancar_app" USING (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "alcance_cuentas_por_cobrar_cajas" ON "cuentas_por_cobrar"."ventas" AS RESTRICTIVE FOR ALL TO "arrancar_app" USING (('cuentas-por-cobrar.cajas' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or caja_id in (
      select a.caja_id from cuentas_por_cobrar.accesos_a_cajas a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) or (clase_de_caja = 'directa' and vendida_por = (select nullif(current_setting('app.usuario_id', true), '')::uuid))) WITH CHECK (('cuentas-por-cobrar.cajas' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))
    or caja_id in (
      select a.caja_id from cuentas_por_cobrar.accesos_a_cajas a
      where a.empresa_id = (select nullif(current_setting('app.empresa_id', true), '')::uuid)
        and a.usuario_id = (select nullif(current_setting('app.usuario_id', true), '')::uuid)
    )) or (clase_de_caja = 'directa' and vendida_por = (select nullif(current_setting('app.usuario_id', true), '')::uuid)));