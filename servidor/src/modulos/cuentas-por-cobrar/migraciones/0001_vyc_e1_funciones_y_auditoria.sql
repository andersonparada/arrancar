-- VYC-E1 (docs/modulos/diseno-ventas-y-caja.md, §24.4, §24.10-S1, §25 y §25.17): lo que la base garantiza por sí sola.
-- Corre como el dueño (sin RLS: las tablas usan `enable` y no `force row level security`).

-- 1. Cada empresa, desde que existe, tiene su fila de funciones, su caja directa y las numeraciones de sus recibos.
-- Función del disparador: `security definer`, `search_path` vacío, SQL estático, solo `new.id`, sin `execute` para
-- nadie (una función de disparador no se puede llamar fuera de un disparador). El `on conflict` de la caja apunta a su
-- único para que un choque de nombre no deje a la empresa sin caja directa sin que nadie se entere. La semilla de las
-- numeraciones usa `on conflict do nothing` sin destino: cubre los tres únicos y el alta nunca falla por repetida.
CREATE FUNCTION cuentas_por_cobrar.preparar_empresa() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  INSERT INTO cuentas_por_cobrar.funciones_de_empresa (empresa_id, caja, credito, cartera, control_de_existencias)
  VALUES (new.id, false, true, true, true)
  ON CONFLICT (empresa_id) DO NOTHING;
  INSERT INTO cuentas_por_cobrar.cajas (empresa_id, nombre, clase)
  VALUES (new.id, 'Venta directa', 'directa')
  ON CONFLICT (empresa_id) WHERE clase = 'directa' DO NOTHING;
  INSERT INTO cuentas_por_cobrar.numeraciones_de_control (empresa_id, nombre, documento, prefijo)
  VALUES (new.id, 'Recibos de cobro', 'recibo_de_cobro', 'RC'), (new.id, 'Recibos de pago', 'recibo_de_pago', 'RP')
  ON CONFLICT DO NOTHING;
  PERFORM 1 FROM cuentas_por_cobrar.funciones_de_empresa WHERE empresa_id = new.id;
  IF NOT found THEN RAISE EXCEPTION 'preparar_empresa: falta la fila de funciones'; END IF;
  PERFORM 1 FROM cuentas_por_cobrar.cajas WHERE empresa_id = new.id AND clase = 'directa';
  IF NOT found THEN RAISE EXCEPTION 'preparar_empresa: falta la caja directa'; END IF;
  RETURN NULL;
END $$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cuentas_por_cobrar.preparar_empresa() FROM PUBLIC;--> statement-breakpoint
CREATE TRIGGER cuentas_por_cobrar_preparar_empresa AFTER INSERT ON core.empresas
  FOR EACH ROW EXECUTE FUNCTION cuentas_por_cobrar.preparar_empresa();--> statement-breakpoint

-- El relleno de las empresas que ya existen: un `insert … select`, no una llamada a la función.
INSERT INTO cuentas_por_cobrar.funciones_de_empresa (empresa_id, caja, credito, cartera, control_de_existencias)
SELECT e.id, false, true, true, true FROM core.empresas e
ON CONFLICT (empresa_id) DO NOTHING;--> statement-breakpoint
INSERT INTO cuentas_por_cobrar.cajas (empresa_id, nombre, clase)
SELECT e.id, 'Venta directa', 'directa' FROM core.empresas e
ON CONFLICT (empresa_id) WHERE clase = 'directa' DO NOTHING;--> statement-breakpoint
INSERT INTO cuentas_por_cobrar.numeraciones_de_control (empresa_id, nombre, documento, prefijo)
SELECT e.id, 'Recibos de cobro', 'recibo_de_cobro', 'RC' FROM core.empresas e
UNION ALL
SELECT e.id, 'Recibos de pago', 'recibo_de_pago', 'RP' FROM core.empresas e
ON CONFLICT DO NOTHING;--> statement-breakpoint

-- 2. Cajas (§24.10-S4): quien crea una caja con turno queda con acceso a ella (la directa no se asigna a nadie), la
-- clase y el origen no cambian nunca y la directa no se borra mientras exista su empresa.
CREATE TRIGGER asignar_al_creador AFTER INSERT ON cuentas_por_cobrar.cajas
  FOR EACH ROW WHEN (new.clase = 'con_turno')
  EXECUTE FUNCTION core.asignar_registro_al_creador('cuentas_por_cobrar.accesos_a_cajas', 'caja_id');--> statement-breakpoint
CREATE TRIGGER cajas_columnas_fijas BEFORE UPDATE ON cuentas_por_cobrar.cajas
  FOR EACH ROW EXECUTE FUNCTION core.proteger_columnas('id', 'empresa_id', 'clase', 'creado_en', 'creado_por');--> statement-breakpoint
-- Si la empresa ya no existe, el borrado viene de su cascada y se deja pasar.
CREATE FUNCTION cuentas_por_cobrar.proteger_caja_directa() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM core.empresas e WHERE e.id = old.empresa_id) THEN RETURN old; END IF;
  RAISE EXCEPTION 'La caja directa no se borra.'
    USING ERRCODE = 'check_violation', CONSTRAINT = 'cajas_directa_intocable';
END $$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cuentas_por_cobrar.proteger_caja_directa() FROM PUBLIC;--> statement-breakpoint
CREATE TRIGGER cajas_directa_intocable BEFORE DELETE ON cuentas_por_cobrar.cajas
  FOR EACH ROW WHEN (old.clase = 'directa') EXECUTE FUNCTION cuentas_por_cobrar.proteger_caja_directa();--> statement-breakpoint

-- 3. Certificaciones FEL (§25.17.6): lo que el permiso por columna no distingue (filas ni valores anteriores). Son
-- `security invoker`, con `search_path` vacío, y fallan cerrados sin `app.usuario_id`. El SQLSTATE propio AR002 sale
-- como `certificacion_fel_inmutable`, sin el texto de PostgreSQL.
CREATE FUNCTION cuentas_por_cobrar.preparar_certificacion_fel() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  usuario uuid := nullif(current_setting('app.usuario_id', true), '')::uuid;
  nit_de_la_empresa text;
  lote record;
BEGIN
  IF usuario IS NULL OR new.escrita_por IS DISTINCT FROM usuario OR new.estado_sat <> 'vigente' THEN
    RAISE EXCEPTION 'certificacion_fel_inmutable' USING ERRCODE = 'AR002';
  END IF;
  SELECT e.nit INTO nit_de_la_empresa FROM core.empresas e WHERE e.id = new.empresa_id;
  IF nit_de_la_empresa IS NULL OR upper(regexp_replace(nit_de_la_empresa, '[\s-]', '', 'g'))
       <> upper(regexp_replace(new.nit_del_emisor, '[\s-]', '', 'g')) THEN
    RAISE EXCEPTION 'certificacion_fel_inmutable' USING ERRCODE = 'AR002';
  END IF;
  IF new.medio = 'transcripcion' OR new.subtipo_de_importacion = 'excel' THEN
    IF new.verificacion <> 'sin_verificar'
       OR num_nonnulls(new.verificado_por, new.verificado_en, new.campos_con_diferencias, new.anulado_en_la_sat_en,
                       new.motivo_de_anulacion_sat, new.medio_de_anulacion, new.anulacion_registrada_por,
                       new.anulacion_registrada_en, new.anulacion_archivo_id) > 0 THEN
      RAISE EXCEPTION 'certificacion_fel_inmutable' USING ERRCODE = 'AR002';
    END IF;
  ELSIF new.verificacion <> 'verificado' OR new.verificado_por IS NOT NULL
        OR (new.medio = 'certificador' AND new.verificado_en IS DISTINCT FROM new.certificado_en) THEN
    RAISE EXCEPTION 'certificacion_fel_inmutable' USING ERRCODE = 'AR002';
  END IF;
  IF new.subtipo_de_importacion = 'xml' THEN new.verificado_en := now(); END IF;
  IF new.medio = 'importacion' THEN
    SELECT l.subtipo, l.creado_por, l.creado_en INTO lote FROM cuentas_por_cobrar.importaciones_de_ventas l
      WHERE l.id = new.importacion_id AND l.empresa_id = new.empresa_id;
    IF NOT found OR lote.subtipo <> new.subtipo_de_importacion OR lote.creado_por IS DISTINCT FROM usuario
       OR lote.creado_en <> transaction_timestamp() THEN
      RAISE EXCEPTION 'certificacion_fel_inmutable' USING ERRCODE = 'AR002';
    END IF;
  END IF;
  RETURN new;
END $$;--> statement-breakpoint
CREATE TRIGGER preparar_certificacion_fel BEFORE INSERT ON cuentas_por_cobrar.certificaciones_fel
  FOR EACH ROW EXECUTE FUNCTION cuentas_por_cobrar.preparar_certificacion_fel();--> statement-breakpoint

CREATE FUNCTION cuentas_por_cobrar.proteger_certificacion_fel() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  usuario uuid := nullif(current_setting('app.usuario_id', true), '')::uuid;
  firmada boolean := old.medio = 'certificador' OR old.subtipo_de_importacion = 'xml';
  pdf_nuevo boolean := old.pdf_archivo_id IS NULL AND new.pdf_archivo_id IS NOT NULL AND old.medio <> 'certificador';
  datos_cambian boolean;
BEGIN
  IF usuario IS NULL THEN RAISE EXCEPTION 'certificacion_fel_inmutable' USING ERRCODE = 'AR002'; END IF;
  -- 1. Lo que nunca cambia (además del privilegio por columna).
  IF (new.id, new.empresa_id, new.origen, new.medio, new.subtipo_de_importacion, new.importacion_id,
      new.nit_del_emisor, new.xml_archivo_id, new.creado_en, new.creado_por)
     IS DISTINCT FROM (old.id, old.empresa_id, old.origen, old.medio, old.subtipo_de_importacion, old.importacion_id,
      old.nit_del_emisor, old.xml_archivo_id, old.creado_en, old.creado_por) THEN
    RAISE EXCEPTION 'certificacion_fel_inmutable' USING ERRCODE = 'AR002';
  END IF;
  -- 2. Los datos del DTE solo se corrigen mientras no estén verificados y vigentes, y lo corregido se vuelve a verificar.
  datos_cambian := (new.tipo_dte, new.autorizacion, new.serie, new.numero, new.fecha_de_emision, new.emitido_en,
                    new.certificado_en, new.codigo_de_establecimiento, new.nit_del_certificador,
                    new.nombre_del_certificador)
                   IS DISTINCT FROM (old.tipo_dte, old.autorizacion, old.serie, old.numero, old.fecha_de_emision,
                    old.emitido_en, old.certificado_en, old.codigo_de_establecimiento, old.nit_del_certificador,
                    old.nombre_del_certificador)
                   OR (new.pdf_archivo_id IS DISTINCT FROM old.pdf_archivo_id AND NOT pdf_nuevo);
  IF datos_cambian THEN
    IF firmada OR old.verificacion = 'verificado' OR old.estado_sat <> 'vigente' OR new.estado_sat <> old.estado_sat THEN
      RAISE EXCEPTION 'certificacion_fel_inmutable' USING ERRCODE = 'AR002';
    END IF;
    new.escrita_por := usuario;
    new.verificacion := 'sin_verificar';
    new.verificado_por := NULL;
    new.verificado_en := NULL;
    new.campos_con_diferencias := NULL;
  ELSE
    -- 3. Quién escribió no cambia por otro camino; 6. el documento del libro solo pasa de nulo a un valor.
    IF new.escrita_por IS DISTINCT FROM old.escrita_por
       OR (new.documento_de_libro_id IS DISTINCT FROM old.documento_de_libro_id AND old.documento_de_libro_id IS NOT NULL) THEN
      RAISE EXCEPTION 'certificacion_fel_inmutable' USING ERRCODE = 'AR002';
    END IF;
    -- 4. Cada cambio de verificación es una transición de la tabla y la firma quien la hace.
    IF new.verificacion IS DISTINCT FROM old.verificacion THEN
      IF NOT ((firmada AND (old.verificacion, new.verificacion) IN
                 (('verificado', 'con_diferencias'), ('verificado', 'no_encontrado'),
                  ('con_diferencias', 'verificado'), ('no_encontrado', 'verificado')))
              OR (NOT firmada AND (old.verificacion, new.verificacion) IN
                 (('sin_verificar', 'verificado'), ('sin_verificar', 'con_diferencias'),
                  ('sin_verificar', 'no_encontrado'), ('no_encontrado', 'verificado'),
                  ('no_encontrado', 'con_diferencias')))) THEN
        RAISE EXCEPTION 'certificacion_fel_inmutable' USING ERRCODE = 'AR002';
      END IF;
      new.verificado_por := usuario;
      new.verificado_en := now();
    ELSIF new.campos_con_diferencias IS DISTINCT FROM old.campos_con_diferencias AND old.verificacion = 'con_diferencias' THEN
      new.verificado_por := usuario;
      new.verificado_en := now();
    ELSIF (new.verificado_por, new.verificado_en, new.campos_con_diferencias)
          IS DISTINCT FROM (old.verificado_por, old.verificado_en, old.campos_con_diferencias) THEN
      RAISE EXCEPTION 'certificacion_fel_inmutable' USING ERRCODE = 'AR002';
    END IF;
  END IF;
  -- 5. La anulación en la SAT solo pasa de vigente a anulado, la firma quien la anota y no se reescribe.
  IF new.estado_sat IS DISTINCT FROM old.estado_sat THEN
    IF NOT (old.estado_sat = 'vigente' AND new.estado_sat = 'anulado') THEN
      RAISE EXCEPTION 'certificacion_fel_inmutable' USING ERRCODE = 'AR002';
    END IF;
    new.anulacion_registrada_por := usuario;
    new.anulacion_registrada_en := now();
  ELSIF (new.anulado_en_la_sat_en, new.motivo_de_anulacion_sat, new.medio_de_anulacion, new.anulacion_registrada_por,
         new.anulacion_registrada_en)
        IS DISTINCT FROM (old.anulado_en_la_sat_en, old.motivo_de_anulacion_sat, old.medio_de_anulacion,
         old.anulacion_registrada_por, old.anulacion_registrada_en) THEN
    RAISE EXCEPTION 'certificacion_fel_inmutable' USING ERRCODE = 'AR002';
  END IF;
  IF new.anulacion_archivo_id IS DISTINCT FROM old.anulacion_archivo_id AND old.anulacion_archivo_id IS NOT NULL THEN
    RAISE EXCEPTION 'certificacion_fel_inmutable' USING ERRCODE = 'AR002';
  END IF;
  RETURN new;
END $$;--> statement-breakpoint
CREATE TRIGGER proteger_certificacion_fel BEFORE UPDATE ON cuentas_por_cobrar.certificaciones_fel
  FOR EACH ROW EXECUTE FUNCTION cuentas_por_cobrar.proteger_certificacion_fel();--> statement-breakpoint

-- La venta no suelta ni cambia su certificación, y su estado fiscal no vuelve atrás (§25.17.5, `seguridad` H2): los
-- `check` aceptan el par («por certificar», sin certificación) y el permiso por columna no mira el valor anterior.
CREATE FUNCTION cuentas_por_cobrar.proteger_certificacion_de_venta() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF (old.certificacion_id IS NOT NULL AND new.certificacion_id IS DISTINCT FROM old.certificacion_id)
     OR (old.estado_fiscal IN ('certificado', 'aceptado', 'transcrito', 'importado')
         AND new.estado_fiscal IS DISTINCT FROM old.estado_fiscal
         AND NOT (old.estado_fiscal = 'certificado' AND new.estado_fiscal = 'aceptado'))
     OR (new.estado_fiscal = 'importado' AND old.estado_fiscal <> 'importado') THEN
    RAISE EXCEPTION 'certificacion_fel_inmutable' USING ERRCODE = 'AR002';
  END IF;
  RETURN new;
END $$;--> statement-breakpoint
CREATE TRIGGER proteger_certificacion_de_venta BEFORE UPDATE OF certificacion_id, estado_fiscal ON cuentas_por_cobrar.ventas
  FOR EACH ROW EXECUTE FUNCTION cuentas_por_cobrar.proteger_certificacion_de_venta();--> statement-breakpoint

-- 4. Auditoría permanente: no se depura mientras exista la empresa (catálogo del core). Corre como dueño.
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES
  ('cuentas-por-cobrar.ventas', 'Conservación de libros y documentos (Código de Comercio art. 382; Código Tributario, por confirmar)'),
  ('cuentas-por-cobrar.turnos', 'Conservación de libros y documentos (Código de Comercio art. 382; Código Tributario, por confirmar)'),
  ('cuentas-por-cobrar.arqueos', 'Conservación de libros y documentos (Código de Comercio art. 382; Código Tributario, por confirmar)'),
  ('cuentas-por-cobrar.formas', 'Conservación de libros y documentos (Código de Comercio art. 382; Código Tributario, por confirmar)'),
  ('cuentas-por-cobrar.regularizaciones', 'Conservación de libros y documentos (Código de Comercio art. 382; Código Tributario, por confirmar)'),
  ('cuentas-por-cobrar.movimientos', 'Conservación de libros y documentos (Código de Comercio art. 382; Código Tributario, por confirmar)'),
  ('cuentas-por-cobrar.cajas', 'Conservación de libros y documentos (Código de Comercio art. 382; Código Tributario, por confirmar)'),
  ('cuentas-por-cobrar.productos', 'Conservación de libros y documentos (Código de Comercio art. 382; Código Tributario, por confirmar)'),
  ('cuentas-por-cobrar.controles', 'Los controles de caja y ventas respaldan lo vendido (Código de Comercio art. 382)'),
  ('cuentas-por-cobrar.funciones', 'Cada cambio de función guarda su motivo y quién autorizó (Código de Comercio art. 382)'),
  ('cuentas-por-cobrar.autorizaciones', 'Autorizaciones de una segunda persona sobre operaciones de caja (Código de Comercio art. 382)'),
  ('cuentas-por-cobrar.inventarios-periodicos', 'Conteos valuados de lo que se vende sin kardex (Código de Comercio art. 382; Código Tributario, por confirmar)'),
  ('cuentas-por-cobrar.numeraciones', 'Conservación de libros y documentos (Código de Comercio art. 382; Código Tributario, por confirmar)'),
  ('cuentas-por-cobrar.certificaciones-fel', 'Conservación de libros y documentos (Código de Comercio art. 382; Código Tributario, por confirmar)'),
  ('cuentas-por-cobrar.importaciones-de-ventas', 'Conservación de libros y documentos (Código de Comercio art. 382; Código Tributario, por confirmar)')
ON CONFLICT DO NOTHING;
