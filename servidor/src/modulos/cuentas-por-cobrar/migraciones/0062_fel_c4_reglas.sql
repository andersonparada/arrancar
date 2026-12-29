-- Factura electrónica C4: la certificación del certificador va ligada a su solicitud y la captura manual marcada con
-- diferencias tiene salida. Se reemplazan las dos funciones de la 0054, que conservan sus disparadores.
CREATE OR REPLACE FUNCTION cuentas_por_cobrar.preparar_certificacion_fel() RETURNS trigger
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
  IF new.medio = 'transcripcion' OR new.subtipo_de_importacion = 'excel' OR new.captura = 'manual' THEN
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
  -- La del certificador sale de su solicitud: de la misma empresa, certificada, con la misma autorización y captura.
  IF new.medio = 'certificador' AND NOT EXISTS (
       SELECT 1 FROM facturacion_fel.solicitudes s
       WHERE s.id = new.solicitud_id AND s.empresa_id = new.empresa_id AND s.operacion = 'emitir'
         AND s.estado = 'certificada' AND s.captura = new.captura
         AND s.autorizacion = new.autorizacion) THEN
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

CREATE OR REPLACE FUNCTION cuentas_por_cobrar.proteger_certificacion_fel() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  usuario uuid := nullif(current_setting('app.usuario_id', true), '')::uuid;
  firmada boolean := (old.medio = 'certificador' AND old.captura = 'automatica') OR old.subtipo_de_importacion = 'xml';
  pdf_nuevo boolean := old.pdf_archivo_id IS NULL AND new.pdf_archivo_id IS NOT NULL AND old.medio <> 'certificador';
  datos_cambian boolean;
BEGIN
  IF usuario IS NULL THEN RAISE EXCEPTION 'certificacion_fel_inmutable' USING ERRCODE = 'AR002'; END IF;
  -- 1. Lo que nunca cambia (además del privilegio por columna).
  IF (new.id, new.empresa_id, new.origen, new.medio, new.subtipo_de_importacion, new.importacion_id,
      new.nit_del_emisor, new.xml_archivo_id, new.captura, new.solicitud_id, new.creado_en, new.creado_por)
     IS DISTINCT FROM (old.id, old.empresa_id, old.origen, old.medio, old.subtipo_de_importacion, old.importacion_id,
      old.nit_del_emisor, old.xml_archivo_id, old.captura, old.solicitud_id, old.creado_en, old.creado_por) THEN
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
    IF firmada OR old.medio = 'certificador' OR old.verificacion = 'verificado' OR old.estado_sat <> 'vigente' OR new.estado_sat <> old.estado_sat THEN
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
                  ('no_encontrado', 'con_diferencias')))
              -- La capturada a mano que salió distinta se vuelve a cotejar; la firma otra persona (verifica_otro).
              OR (old.captura = 'manual' AND (old.verificacion, new.verificacion) = ('con_diferencias', 'verificado'))) THEN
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
  -- 5. Ante la SAT solo se sale de vigente: a anulado (lo firma quien lo anota) o a rechazado. No se reescribe.
  IF new.estado_sat IS DISTINCT FROM old.estado_sat
     AND NOT (old.estado_sat = 'vigente' AND new.estado_sat IN ('anulado', 'rechazado')) THEN
    RAISE EXCEPTION 'certificacion_fel_inmutable' USING ERRCODE = 'AR002';
  END IF;
  IF new.estado_sat = 'anulado' AND old.estado_sat = 'vigente' THEN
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
END $$;
