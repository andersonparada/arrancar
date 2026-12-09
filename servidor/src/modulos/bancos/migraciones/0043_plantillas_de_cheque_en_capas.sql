CREATE TABLE "bancos"."plantillas_de_cheque" (
	"clave" text PRIMARY KEY NOT NULL,
	"creada_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creada_por" uuid,
	CONSTRAINT "plantillas_de_cheque_clave_valida" CHECK ("bancos"."plantillas_de_cheque"."clave" ~ '^[a-z][a-z0-9_]{2,39}$')
);
--> statement-breakpoint
ALTER TABLE "bancos"."plantillas_de_cheque" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "bancos"."retiros_de_versiones_de_cheque" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"clave" text NOT NULL,
	"numero" integer NOT NULL,
	"motivo" text NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid DEFAULT nullif(current_setting('app.usuario_id', true), '')::uuid NOT NULL,
	CONSTRAINT "retiros_de_versiones_de_cheque_motivo_valido" CHECK (char_length(btrim("bancos"."retiros_de_versiones_de_cheque"."motivo")) between 1 and 300)
);
--> statement-breakpoint
ALTER TABLE "bancos"."retiros_de_versiones_de_cheque" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "bancos"."versiones_de_plantillas_de_cheque" (
	"clave" text NOT NULL,
	"numero" integer NOT NULL,
	"accion" text NOT NULL,
	"nombre" text NOT NULL,
	"descripcion" text NOT NULL,
	"formato" jsonb NOT NULL,
	"huella" text NOT NULL,
	"activa" boolean NOT NULL,
	"motivo" text,
	"creada_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creada_por" uuid,
	CONSTRAINT "versiones_de_plantillas_de_cheque_pkey" PRIMARY KEY("clave","numero"),
	CONSTRAINT "versiones_de_plantillas_numero_valido" CHECK ("bancos"."versiones_de_plantillas_de_cheque"."numero" >= 1),
	CONSTRAINT "versiones_de_plantillas_accion_valida" CHECK ("bancos"."versiones_de_plantillas_de_cheque"."accion" in ('publicar', 'inactivar', 'reactivar')),
	CONSTRAINT "versiones_de_plantillas_la_primera_publica" CHECK ("bancos"."versiones_de_plantillas_de_cheque"."numero" > 1 or "bancos"."versiones_de_plantillas_de_cheque"."accion" = 'publicar'),
	CONSTRAINT "versiones_de_plantillas_nombre_valido" CHECK (char_length("bancos"."versiones_de_plantillas_de_cheque"."nombre") between 1 and 80),
	CONSTRAINT "versiones_de_plantillas_descripcion_valida" CHECK (char_length("bancos"."versiones_de_plantillas_de_cheque"."descripcion") between 1 and 300),
	CONSTRAINT "versiones_de_plantillas_formato_objeto" CHECK (jsonb_typeof("bancos"."versiones_de_plantillas_de_cheque"."formato") = 'object'),
	CONSTRAINT "versiones_de_plantillas_formato_pequeno" CHECK (octet_length("bancos"."versiones_de_plantillas_de_cheque"."formato"::text) <= 16384),
	CONSTRAINT "versiones_de_plantillas_huella_valida" CHECK ("bancos"."versiones_de_plantillas_de_cheque"."huella" ~ '^v[0-9]+:[0-9a-f]{64}$'),
	CONSTRAINT "versiones_de_plantillas_motivo_valido" CHECK ("bancos"."versiones_de_plantillas_de_cheque"."numero" = 1 or coalesce(char_length(btrim("bancos"."versiones_de_plantillas_de_cheque"."motivo")) between 1 and 300, false)),
	CONSTRAINT "versiones_de_plantillas_autor_desde_la_segunda" CHECK ("bancos"."versiones_de_plantillas_de_cheque"."numero" = 1 or "bancos"."versiones_de_plantillas_de_cheque"."creada_por" is not null)
);
--> statement-breakpoint
ALTER TABLE "bancos"."versiones_de_plantillas_de_cheque" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
-- S-6: la historia de versiones es la única auditoría de la base, así que la autoría no la escribe la aplicación: el
-- disparador impone quién y cuándo sin importar lo que traiga el `insert` (nulo solo si inserta el dueño, como la semilla).
CREATE FUNCTION bancos.autoria_de_plantillas_de_cheque() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, bancos
AS $$
BEGIN
  NEW.creada_por := nullif(current_setting('app.usuario_id', true), '')::uuid;
  NEW.creada_en := now();
  RETURN NEW;
END;
$$;--> statement-breakpoint
CREATE FUNCTION bancos.autoria_de_retiros_de_versiones_de_cheque() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, bancos
AS $$
BEGIN
  NEW.creado_por := nullif(current_setting('app.usuario_id', true), '')::uuid;
  NEW.creado_en := now();
  RETURN NEW;
END;
$$;--> statement-breakpoint
CREATE TRIGGER autoria_de_plantillas_de_cheque BEFORE INSERT ON "bancos"."plantillas_de_cheque"
FOR EACH ROW EXECUTE FUNCTION bancos.autoria_de_plantillas_de_cheque();--> statement-breakpoint
CREATE TRIGGER autoria_de_versiones_de_plantillas_de_cheque BEFORE INSERT ON "bancos"."versiones_de_plantillas_de_cheque"
FOR EACH ROW EXECUTE FUNCTION bancos.autoria_de_plantillas_de_cheque();--> statement-breakpoint
CREATE TRIGGER autoria_de_retiros_de_versiones_de_cheque BEFORE INSERT ON "bancos"."retiros_de_versiones_de_cheque"
FOR EACH ROW EXECUTE FUNCTION bancos.autoria_de_retiros_de_versiones_de_cheque();--> statement-breakpoint
-- La semilla: la versión 1 de las cuatro bases de fábrica, con el formato y la huella de `semilla-de-plantillas.ts`
-- (generados con un guion y literales aquí; la migración no importa código). Una prueba revisa que sigan iguales.
INSERT INTO "bancos"."plantillas_de_cheque" ("clave") VALUES
  ('voucher_carta_arriba'),
  ('voucher_carta_en_medio'),
  ('cheque_suelto'),
  ('cheque_suelto_casillas');--> statement-breakpoint
INSERT INTO "bancos"."versiones_de_plantillas_de_cheque"
  ("clave", "numero", "accion", "nombre", "descripcion", "formato", "huella", "activa") VALUES
  ('voucher_carta_arriba', 1, 'publicar', 'Voucher en carta, cheque arriba', 'Hoja carta: el cheque en el tercio de arriba y el comprobante abajo. Medidas aproximadas: haga la prueba de alineación antes de imprimir un cheque real.',
   '{"papel":{"anchoMm":215.9,"altoMm":279.4},"desplazamiento":{"xMm":0,"yMm":0},"letra":{"familia":"monoespaciada","tamanoPt":10},"fecha":{"modo":"texto","lugarYFecha":{"xMm":95,"yMm":12,"anchoMm":75,"visible":true,"alineacion":"derecha"}},"beneficiario":{"xMm":25,"yMm":24,"anchoMm":105,"visible":true},"montoEnNumeros":{"xMm":135,"yMm":24,"anchoMm":35,"visible":true},"montoEnLetras":{"xMm":25,"yMm":33,"anchoMm":145,"visible":true,"segundaLinea":{"xMm":25,"yMm":40,"anchoMm":145}},"noNegociable":{"xMm":25,"yMm":52,"anchoMm":45,"visible":true,"preimpreso":false},"paraAbonoEnCuenta":{"xMm":90,"yMm":52,"anchoMm":60,"visible":true,"preimpreso":false},"talonFecha":null,"talonBeneficiario":null,"talonMonto":null,"talonConcepto":null,"comprobante":{"yMm":100,"altoMm":170}}'::jsonb,
   'v1:33c08ef040e414696a8c7c48c422ea850ad9f238e5fbcc2e7e32449c74aafb08', true),
  ('voucher_carta_en_medio', 1, 'publicar', 'Voucher en carta, talón, cheque en medio y comprobante', 'Hoja carta de tres cuerpos: talón arriba, cheque en medio y comprobante abajo. Medidas aproximadas: haga la prueba de alineación antes de imprimir un cheque real.',
   '{"papel":{"anchoMm":215.9,"altoMm":279.4},"desplazamiento":{"xMm":0,"yMm":0},"letra":{"familia":"monoespaciada","tamanoPt":10},"fecha":{"modo":"texto","lugarYFecha":{"xMm":95,"yMm":107,"anchoMm":75,"visible":true,"alineacion":"derecha"}},"beneficiario":{"xMm":25,"yMm":119,"anchoMm":105,"visible":true},"montoEnNumeros":{"xMm":135,"yMm":119,"anchoMm":35,"visible":true},"montoEnLetras":{"xMm":25,"yMm":128,"anchoMm":145,"visible":true,"segundaLinea":{"xMm":25,"yMm":135,"anchoMm":145}},"noNegociable":{"xMm":25,"yMm":147,"anchoMm":45,"visible":true,"preimpreso":false},"paraAbonoEnCuenta":{"xMm":90,"yMm":147,"anchoMm":60,"visible":true,"preimpreso":false},"talonFecha":{"xMm":15,"yMm":15,"anchoMm":60,"visible":true,"alineacion":"izquierda"},"talonBeneficiario":{"xMm":15,"yMm":25,"anchoMm":90,"visible":true,"alineacion":"izquierda"},"talonMonto":{"xMm":15,"yMm":35,"anchoMm":40,"visible":true,"alineacion":"derecha"},"talonConcepto":{"xMm":15,"yMm":45,"anchoMm":100,"visible":true,"alineacion":"izquierda"},"comprobante":{"yMm":190,"altoMm":85}}'::jsonb,
   'v1:32ae06c9b21fdc5104cff56800cbe2ba13e33bf822ca43732a1120e9db653a1c', true),
  ('cheque_suelto', 1, 'publicar', 'Cheque suelto', 'Solo el cheque, alimentación manual; el comprobante sale en hoja carta aparte. Medidas aproximadas: haga la prueba de alineación antes de imprimir un cheque real.',
   '{"papel":{"anchoMm":175,"altoMm":76},"desplazamiento":{"xMm":0,"yMm":0},"letra":{"familia":"monoespaciada","tamanoPt":10},"fecha":{"modo":"texto","lugarYFecha":{"xMm":95,"yMm":12,"anchoMm":75,"visible":true,"alineacion":"derecha"}},"beneficiario":{"xMm":25,"yMm":24,"anchoMm":105,"visible":true},"montoEnNumeros":{"xMm":135,"yMm":24,"anchoMm":35,"visible":true},"montoEnLetras":{"xMm":25,"yMm":33,"anchoMm":145,"visible":true,"segundaLinea":{"xMm":25,"yMm":40,"anchoMm":145}},"noNegociable":{"xMm":25,"yMm":52,"anchoMm":45,"visible":true,"preimpreso":false},"paraAbonoEnCuenta":{"xMm":90,"yMm":52,"anchoMm":60,"visible":true,"preimpreso":false},"talonFecha":null,"talonBeneficiario":null,"talonMonto":null,"talonConcepto":null,"comprobante":null}'::jsonb,
   'v1:e80b1d2c7333f0b690275e3dabaa8c00f5c7348f196730d8be9528bb549710aa', true),
  ('cheque_suelto_casillas', 1, 'publicar', 'Cheque suelto con la fecha en casillas', 'Como el cheque suelto, para formularios con casillas de día, mes y año. Medidas aproximadas: haga la prueba de alineación antes de imprimir un cheque real.',
   '{"papel":{"anchoMm":175,"altoMm":76},"desplazamiento":{"xMm":0,"yMm":0},"letra":{"familia":"monoespaciada","tamanoPt":10},"fecha":{"modo":"casillas","lugar":{"xMm":40,"yMm":12,"anchoMm":40,"visible":true},"dia":{"xMm":105,"yMm":12,"anchoMm":8,"visible":true},"mes":{"xMm":118,"yMm":12,"anchoMm":8,"visible":true},"anio":{"xMm":131,"yMm":12,"anchoMm":14,"visible":true}},"beneficiario":{"xMm":25,"yMm":24,"anchoMm":105,"visible":true},"montoEnNumeros":{"xMm":135,"yMm":24,"anchoMm":35,"visible":true},"montoEnLetras":{"xMm":25,"yMm":33,"anchoMm":145,"visible":true,"segundaLinea":{"xMm":25,"yMm":40,"anchoMm":145}},"noNegociable":{"xMm":25,"yMm":52,"anchoMm":45,"visible":true,"preimpreso":false},"paraAbonoEnCuenta":{"xMm":90,"yMm":52,"anchoMm":60,"visible":true,"preimpreso":false},"talonFecha":null,"talonBeneficiario":null,"talonMonto":null,"talonConcepto":null,"comprobante":null}'::jsonb,
   'v1:4a1baa755e9cc6f06b80806afe91f915780f680dfd6f52fffedb94bc34ab0e2f', true);--> statement-breakpoint
-- Lo existente queda en la versión 1 de su base.
ALTER TABLE "bancos"."chequeras" DROP CONSTRAINT "chequeras_plantilla_valida";--> statement-breakpoint
ALTER TABLE "bancos"."chequeras" DROP CONSTRAINT "chequeras_apertura_sin_formato";--> statement-breakpoint
ALTER TABLE "bancos"."formatos_de_cheque" DROP CONSTRAINT "formatos_de_cheque_base_valida";--> statement-breakpoint
ALTER TABLE "bancos"."chequeras" ADD COLUMN "version_de_plantilla" integer;--> statement-breakpoint
UPDATE "bancos"."chequeras" SET "version_de_plantilla" = 1 WHERE "plantilla_de_cheque" IS NOT NULL;--> statement-breakpoint
ALTER TABLE "bancos"."chequeras" ADD COLUMN "ajuste_de_formato" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "bancos"."chequeras" ADD COLUMN "huella_probada" text;--> statement-breakpoint
ALTER TABLE "bancos"."chequeras" ADD COLUMN "probado_por" uuid;--> statement-breakpoint
ALTER TABLE "bancos"."chequeras" ADD COLUMN "probado_en" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "bancos"."formatos_de_cheque" ADD COLUMN "version_de_base" integer;--> statement-breakpoint
UPDATE "bancos"."formatos_de_cheque" SET "version_de_base" = 1;--> statement-breakpoint
ALTER TABLE "bancos"."formatos_de_cheque" ALTER COLUMN "version_de_base" SET NOT NULL;--> statement-breakpoint
-- La huella no se calcula en SQL igual que en Node: lo probado se vuelve a probar.
UPDATE "bancos"."formatos_de_cheque" SET "probado_en" = NULL;--> statement-breakpoint
ALTER TABLE "bancos"."formatos_de_cheque" ADD COLUMN "huella_probada" text;--> statement-breakpoint
ALTER TABLE "bancos"."formatos_de_cheque" ADD COLUMN "probado_por" uuid;--> statement-breakpoint
ALTER TABLE "bancos"."impresiones_de_cheques" ADD COLUMN "huella" text;--> statement-breakpoint
ALTER TABLE "bancos"."impresiones_de_cheques" ADD COLUMN "formato_probado" boolean;--> statement-breakpoint
ALTER TABLE "bancos"."retiros_de_versiones_de_cheque" ADD CONSTRAINT "retiros_de_versiones_de_cheque_version_fk" FOREIGN KEY ("clave","numero") REFERENCES "bancos"."versiones_de_plantillas_de_cheque"("clave","numero") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bancos"."versiones_de_plantillas_de_cheque" ADD CONSTRAINT "versiones_de_plantillas_de_cheque_clave_fk" FOREIGN KEY ("clave") REFERENCES "bancos"."plantillas_de_cheque"("clave") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "retiros_de_versiones_de_cheque_version_idx" ON "bancos"."retiros_de_versiones_de_cheque" USING btree ("clave","numero");--> statement-breakpoint
ALTER TABLE "bancos"."chequeras" ADD CONSTRAINT "chequeras_version_de_plantilla_fk" FOREIGN KEY ("plantilla_de_cheque","version_de_plantilla") REFERENCES "bancos"."versiones_de_plantillas_de_cheque"("clave","numero") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bancos"."formatos_de_cheque" ADD CONSTRAINT "formatos_de_cheque_version_de_base_fk" FOREIGN KEY ("base","version_de_base") REFERENCES "bancos"."versiones_de_plantillas_de_cheque"("clave","numero") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "chequeras_plantilla_idx" ON "bancos"."chequeras" USING btree ("plantilla_de_cheque","version_de_plantilla");--> statement-breakpoint
CREATE INDEX "formatos_de_cheque_base_idx" ON "bancos"."formatos_de_cheque" USING btree ("base","version_de_base");--> statement-breakpoint
ALTER TABLE "bancos"."chequeras" ADD CONSTRAINT "chequeras_plantilla_con_version" CHECK (("bancos"."chequeras"."plantilla_de_cheque" is null) = ("bancos"."chequeras"."version_de_plantilla" is null));--> statement-breakpoint
ALTER TABLE "bancos"."chequeras" ADD CONSTRAINT "chequeras_ajuste_objeto" CHECK (jsonb_typeof("bancos"."chequeras"."ajuste_de_formato") = 'object');--> statement-breakpoint
ALTER TABLE "bancos"."chequeras" ADD CONSTRAINT "chequeras_ajuste_pequeno" CHECK (octet_length("bancos"."chequeras"."ajuste_de_formato"::text) <= 16384);--> statement-breakpoint
ALTER TABLE "bancos"."chequeras" ADD CONSTRAINT "chequeras_huella_valida" CHECK ("bancos"."chequeras"."huella_probada" ~ '^v[0-9]+:[0-9a-f]{64}$');--> statement-breakpoint
ALTER TABLE "bancos"."chequeras" ADD CONSTRAINT "chequeras_prueba_completa" CHECK (("bancos"."chequeras"."probado_en" is null) = ("bancos"."chequeras"."huella_probada" is null) and ("bancos"."chequeras"."probado_en" is null) = ("bancos"."chequeras"."probado_por" is null));--> statement-breakpoint
ALTER TABLE "bancos"."chequeras" ADD CONSTRAINT "chequeras_apertura_sin_formato" CHECK (not "bancos"."chequeras"."de_apertura" or ("bancos"."chequeras"."formato_de_cheque_id" is null and "bancos"."chequeras"."plantilla_de_cheque" is null and "bancos"."chequeras"."ajuste_de_formato" = '{}'::jsonb and "bancos"."chequeras"."huella_probada" is null));--> statement-breakpoint
ALTER TABLE "bancos"."formatos_de_cheque" ADD CONSTRAINT "formatos_de_cheque_ajustes_pequenos" CHECK (octet_length("bancos"."formatos_de_cheque"."ajustes"::text) <= 16384);--> statement-breakpoint
ALTER TABLE "bancos"."formatos_de_cheque" ADD CONSTRAINT "formatos_de_cheque_huella_valida" CHECK ("bancos"."formatos_de_cheque"."huella_probada" ~ '^v[0-9]+:[0-9a-f]{64}$');--> statement-breakpoint
ALTER TABLE "bancos"."formatos_de_cheque" ADD CONSTRAINT "formatos_de_cheque_prueba_completa" CHECK (("bancos"."formatos_de_cheque"."probado_en" is null) = ("bancos"."formatos_de_cheque"."huella_probada" is null) and ("bancos"."formatos_de_cheque"."probado_en" is null) = ("bancos"."formatos_de_cheque"."probado_por" is null));--> statement-breakpoint
ALTER TABLE "bancos"."impresiones_de_cheques" ADD CONSTRAINT "impresiones_de_cheques_huella_valida" CHECK ("bancos"."impresiones_de_cheques"."huella" ~ '^v[0-9]+:[0-9a-f]{64}$');--> statement-breakpoint
CREATE POLICY "agregar_por_superacceso" ON "bancos"."plantillas_de_cheque" AS PERMISSIVE FOR INSERT TO "arrancar_app" WITH CHECK (core.transaccion_de_superacceso());--> statement-breakpoint
CREATE POLICY "leer_en_la_instalacion" ON "bancos"."plantillas_de_cheque" AS PERMISSIVE FOR SELECT TO "arrancar_app" USING (true);--> statement-breakpoint
CREATE POLICY "agregar_por_superacceso" ON "bancos"."retiros_de_versiones_de_cheque" AS PERMISSIVE FOR INSERT TO "arrancar_app" WITH CHECK (core.transaccion_de_superacceso());--> statement-breakpoint
CREATE POLICY "leer_en_la_instalacion" ON "bancos"."retiros_de_versiones_de_cheque" AS PERMISSIVE FOR SELECT TO "arrancar_app" USING (true);--> statement-breakpoint
CREATE POLICY "agregar_por_superacceso" ON "bancos"."versiones_de_plantillas_de_cheque" AS PERMISSIVE FOR INSERT TO "arrancar_app" WITH CHECK (core.transaccion_de_superacceso());--> statement-breakpoint
CREATE POLICY "leer_en_la_instalacion" ON "bancos"."versiones_de_plantillas_de_cheque" AS PERMISSIVE FOR SELECT TO "arrancar_app" USING (true);
--> statement-breakpoint
-- S-1 y P-13.6: solo conteos por versión, sin nombres de cuentas. «Probados» cuenta los que tienen una prueba
-- confirmada (`huella_probada`); si esa huella sigue siendo la del formato resuelto solo se sabe en el servidor.
-- Las chequeras cuentan con su plantilla directa o con la versión de su formato.
CREATE FUNCTION bancos.uso_de_plantillas_de_cheque()
RETURNS TABLE (clave text, numero integer, cuentas integer, formatos integer, chequeras integer,
               formatos_probados integer, chequeras_probadas integer)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, bancos, core
AS $$
  WITH usos_de_formatos AS (
    SELECT f.base AS clave, f.version_de_base AS numero, f.cuenta_id, f.huella_probada IS NOT NULL AS probado
    FROM bancos.formatos_de_cheque f
  ), usos_de_chequeras AS (
    SELECT coalesce(c.plantilla_de_cheque, f.base) AS clave,
           coalesce(c.version_de_plantilla, f.version_de_base) AS numero,
           e.cuenta_id, c.huella_probada IS NOT NULL AS probado
    FROM bancos.chequeras c
    JOIN core.empresas e ON e.id = c.empresa_id
    LEFT JOIN bancos.formatos_de_cheque f ON f.id = c.formato_de_cheque_id
    WHERE c.plantilla_de_cheque IS NOT NULL OR f.id IS NOT NULL
  )
  SELECT v.clave, v.numero,
    (SELECT count(DISTINCT u.cuenta_id)
       FROM (SELECT a.cuenta_id, a.clave, a.numero FROM usos_de_formatos a
             UNION SELECT b.cuenta_id, b.clave, b.numero FROM usos_de_chequeras b) u
      WHERE u.clave = v.clave AND u.numero = v.numero)::integer,
    (SELECT count(*) FROM usos_de_formatos a WHERE a.clave = v.clave AND a.numero = v.numero)::integer,
    (SELECT count(*) FROM usos_de_chequeras b WHERE b.clave = v.clave AND b.numero = v.numero)::integer,
    (SELECT count(*) FROM usos_de_formatos a WHERE a.clave = v.clave AND a.numero = v.numero AND a.probado)::integer,
    (SELECT count(*) FROM usos_de_chequeras b WHERE b.clave = v.clave AND b.numero = v.numero AND b.probado)::integer
  FROM bancos.versiones_de_plantillas_de_cheque v
  ORDER BY v.clave, v.numero
$$;
--> statement-breakpoint
-- S-1: las chequeras con ajuste fino que usan un formato, de cualquier empresa de la cuenta de la transacción (la RLS
-- de `chequeras` solo deja ver las de la empresa activa). Sin serie ni nombre de empresa. Un formato que no es de la
-- cuenta de la transacción no devuelve ninguna fila.
CREATE FUNCTION bancos.ajustes_que_dependen_del_formato(formato_id uuid)
RETURNS TABLE (chequera_id uuid, empresa_id uuid, ajuste_de_formato jsonb)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, bancos, core
AS $$
  SELECT c.id, c.empresa_id, c.ajuste_de_formato
  FROM bancos.formatos_de_cheque f
  JOIN bancos.chequeras c ON c.formato_de_cheque_id = f.id
  JOIN core.empresas e ON e.id = c.empresa_id AND e.cuenta_id = f.cuenta_id
  WHERE f.id = formato_id
    AND f.cuenta_id = nullif(current_setting('app.cuenta_id', true), '')::uuid
    AND c.ajuste_de_formato <> '{}'::jsonb
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION bancos.uso_de_plantillas_de_cheque(), bancos.ajustes_que_dependen_del_formato(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION bancos.uso_de_plantillas_de_cheque(), bancos.ajustes_que_dependen_del_formato(uuid) TO arrancar_app;
