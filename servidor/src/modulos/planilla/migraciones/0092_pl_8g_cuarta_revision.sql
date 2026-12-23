-- PL-8g (§37.29): fecha de anulación del descuento, reintegro por pagar al calcular el finiquito y la cifra de bancarización.
ALTER TABLE "planilla"."descuentos_programados" DISABLE TRIGGER USER;
--> statement-breakpoint
-- La de la auditoría (`anular`) y, si falta, la del último cambio; ambas en el día de Guatemala.
UPDATE planilla.descuentos_programados d
   SET fecha_de_anulacion = (coalesce(
         (SELECT max(a.creado_en) FROM core.auditoria a
           WHERE a.recurso = 'planilla.descuentos' AND a.registro_id = d.id::text AND a.accion = 'anular'),
         d.actualizado_en) AT TIME ZONE 'America/Guatemala')::date
 WHERE d.estado = 'anulado';
--> statement-breakpoint
UPDATE planilla.descuentos_programados d
   SET anulado_por = coalesce(
         (SELECT a.usuario_id FROM core.auditoria a
           WHERE a.recurso = 'planilla.descuentos' AND a.registro_id = d.id::text AND a.accion = 'anular'
           ORDER BY a.creado_en DESC LIMIT 1),
         d.actualizado_por)
 WHERE d.estado = 'anulado';
--> statement-breakpoint
ALTER TABLE "planilla"."descuentos_programados" ENABLE TRIGGER USER;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.proteger_descuento_aplicado()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, planilla
AS $$
DECLARE
  libres text[] := ARRAY['estado', 'motivo', 'cubierto_en_planilla_id', 'localidad_id', 'grupo_de_pago_id',
                         'causa_del_cierre', 'abono_que_cerro_id', 'fecha_de_anulacion', 'anulado_por', 'actualizado_en', 'actualizado_por'];
BEGIN
  IF (to_jsonb(NEW) - libres) = (to_jsonb(OLD) - libres) AND NOT (NEW.estado = 'anulado' AND OLD.estado <> 'anulado') THEN
    RETURN NEW;
  END IF;
  IF NOT planilla.descuento_aplicado(OLD.id) THEN RETURN NEW; END IF;
  -- Lo único que cambia de un descuento aplicado: el monto que una condonación al corregir le había quitado y que se
  -- anula en esta misma transacción.
  IF NEW.estado <> 'anulado'
     AND (to_jsonb(NEW) - libres - 'monto_total') = (to_jsonb(OLD) - libres - 'monto_total')
     AND NEW.monto_total = OLD.monto_total + (
       SELECT sum(c.monto) FROM planilla.condonaciones c
        WHERE c.descuento_id = OLD.id AND c.origen = 'corregir' AND c.estado = 'anulada' AND c.anulada_en = now()) THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'descuento_con_aplicaciones' USING ERRCODE = 'AR010';
END;
$$;
--> statement-breakpoint
CREATE FUNCTION planilla.proteger_fecha_de_anulacion()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, planilla, pg_temp
AS $$
BEGIN
  RAISE EXCEPTION 'causa_del_cierre_fija' USING ERRCODE = 'AR010';
END;
$$;
--> statement-breakpoint
CREATE TRIGGER proteger_fecha_de_anulacion BEFORE UPDATE OF fecha_de_anulacion ON planilla.descuentos_programados
  FOR EACH ROW WHEN (OLD.estado = 'anulado' AND NEW.estado = 'anulado'
    AND NEW.fecha_de_anulacion IS DISTINCT FROM OLD.fecha_de_anulacion)
  EXECUTE FUNCTION planilla.proteger_fecha_de_anulacion();
--> statement-breakpoint
-- Por qué cerró después lo que esta planilla descontaba: el texto del rechazo al anularla depende de la causa (§37.29, 8).
CREATE FUNCTION planilla.causa_de_lo_cerrado_despues_de(planilla uuid)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT d.causa_del_cierre FROM planilla.descuentos_programados d
   WHERE d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND d.causa_del_cierre IN ('condonacion', 'anulacion')
     AND EXISTS (
       SELECT 1 FROM planilla.lineas_de_recibo l
         JOIN planilla.recibos rc ON rc.id = l.recibo_id
        WHERE l.descuento_programado_id = d.id AND rc.planilla_id = planilla)
   ORDER BY d.causa_del_cierre = 'condonacion' DESC
   LIMIT 1;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.causa_de_lo_cerrado_despues_de(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.causa_de_lo_cerrado_despues_de(uuid) TO arrancar_app;
--> statement-breakpoint
-- La misma condición que detiene la aprobación, antes de que haya recibos: la relación que termina en `fin`.
CREATE FUNCTION planilla.debe_reintegro_en_la_relacion(trabajador uuid, fin date)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM planilla.abonos_y_reintegros a
      JOIN planilla.descuentos_programados d ON d.id = a.descuento_id
     WHERE a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       AND d.trabajador_id = trabajador AND a.estado = 'por_pagar' AND d.estado = 'vigente'
       AND planilla.entra_al_finiquito(d.id, fin, fin));
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.debe_reintegro_en_la_relacion(uuid, date) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.debe_reintegro_en_la_relacion(uuid, date) TO arrancar_app;
--> statement-breakpoint
-- Sin la cifra, el aviso de bancarización no sale nunca. Solo se carga si soporte no la cargó ya; queda en su bitácora.
WITH nuevas AS (
  INSERT INTO "planilla"."parametros_legales" ("clave", "vigente_desde", "version", "valor", "fuente")
  SELECT 'umbral_bancarizacion', '2026-01-01', 1, 30000.0000,
         'Decreto 20-2006, art. 20, reformado por el Decreto 4-2012, art. 27 (por cotejar con el DCA)'
   WHERE NOT EXISTS (SELECT 1 FROM "planilla"."parametros_legales" WHERE "clave" = 'umbral_bancarizacion')
  RETURNING "clave", "vigente_desde", "version", "valor"
)
INSERT INTO "core"."bitacora_superacceso" ("usuario_id", "empresa_id", "accion", "detalle")
SELECT u."id", NULL, 'planilla.parametro_agregado',
  jsonb_build_object('tabla', 'planilla.parametros_legales', 'clave', n."clave", 'vigenteDesde', n."vigente_desde", 'version', n."version", 'valor', n."valor"::text)
FROM nuevas n
CROSS JOIN (SELECT "id" FROM "core"."usuarios" WHERE "es_superacceso" ORDER BY "creado_en" LIMIT 1) u;
