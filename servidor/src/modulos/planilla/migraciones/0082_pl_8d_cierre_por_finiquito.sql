-- PL-8d con PL-8f (docs/modulos/diseno-planilla.md §37.18, decisión 3). Corre como el dueño de la base. El finiquito cierra los
-- descuentos con la causa `planilla`; «lo cerró un finiquito» se deduce del tipo de la planilla que lo cubrió. No existe la
-- causa `finiquito`.

ALTER TABLE "planilla"."descuentos_programados" DROP CONSTRAINT "descuentos_causa_valida";--> statement-breakpoint
ALTER TABLE "planilla"."descuentos_programados" ADD CONSTRAINT "descuentos_causa_valida"
  CHECK ("causa_del_cierre" IS NULL OR "causa_del_cierre" IN ('abono', 'planilla', 'condonacion', 'anulacion', 'manual'));--> statement-breakpoint

-- ¿Lo cerró un finiquito aprobado o pagado?
CREATE FUNCTION planilla.cerrado_por_finiquito(descuento uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT EXISTS (
    SELECT 1 FROM planilla.descuentos_programados d
      JOIN planilla.planillas p ON p.id = d.cubierto_en_planilla_id
     WHERE d.id = descuento AND d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       AND d.estado = 'terminado' AND d.causa_del_cierre = 'planilla'
       AND p.tipo = 'finiquito' AND p.estado IN ('aprobada', 'pagada'));
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.cerrado_por_finiquito(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.cerrado_por_finiquito(uuid) TO arrancar_app;--> statement-breakpoint

-- ¿Algún descuento con líneas de esa planilla lo cerró un finiquito que no es ella?
CREATE FUNCTION planilla.hay_descuentos_en_finiquito_de(planilla uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT EXISTS (
    SELECT 1 FROM planilla.descuentos_programados d
     WHERE d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       AND d.cubierto_en_planilla_id IS DISTINCT FROM planilla
       AND planilla.cerrado_por_finiquito(d.id)
       AND EXISTS (
         SELECT 1 FROM planilla.lineas_de_recibo l
           JOIN planilla.recibos rc ON rc.id = l.recibo_id
          WHERE l.descuento_programado_id = d.id AND rc.planilla_id = planilla));
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.hay_descuentos_en_finiquito_de(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.hay_descuentos_en_finiquito_de(uuid) TO arrancar_app;--> statement-breakpoint

CREATE OR REPLACE FUNCTION planilla.hay_descuentos_cerrados_despues_de(planilla uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT EXISTS (
    SELECT 1
      FROM planilla.descuentos_programados d
     WHERE d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       AND d.causa_del_cierre IN ('condonacion', 'anulacion')
       AND EXISTS (
         SELECT 1 FROM planilla.lineas_de_recibo l
           JOIN planilla.recibos rc ON rc.id = l.recibo_id
          WHERE l.descuento_programado_id = d.id AND rc.planilla_id = planilla));
$$;--> statement-breakpoint

-- Lo que cerró un finiquito solo se reabre anulando ese finiquito: la planilla ya está anulada cuando se reabre.
CREATE FUNCTION planilla.proteger_cierre_por_finiquito()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM planilla.planillas p
              WHERE p.id = OLD.cubierto_en_planilla_id AND p.tipo = 'finiquito' AND p.estado IN ('aprobada', 'pagada')) THEN
    RAISE EXCEPTION 'abono_de_descuento_cerrado' USING ERRCODE = 'AR010';
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.proteger_cierre_por_finiquito() FROM PUBLIC;--> statement-breakpoint
CREATE TRIGGER proteger_cierre_por_finiquito BEFORE UPDATE OF estado ON "planilla"."descuentos_programados"
  FOR EACH ROW WHEN (OLD.estado = 'terminado' AND NEW.estado = 'vigente' AND OLD.causa_del_cierre = 'planilla')
  EXECUTE FUNCTION planilla.proteger_cierre_por_finiquito();--> statement-breakpoint

-- Además de lo que cubrió la planilla anulada (o un abono), vuelve a vigente lo que cerró otra planilla posterior que no sea
-- finiquito si, sin la anulada, le queda saldo. La posterior no se toca.
CREATE OR REPLACE FUNCTION planilla.reabrir_descuentos_cubiertos(planilla uuid)
RETURNS TABLE (descuento_id uuid, anterior jsonb)
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  UPDATE planilla.descuentos_programados d
     SET estado = 'vigente', cubierto_en_planilla_id = NULL, causa_del_cierre = NULL, abono_que_cerro_id = NULL,
         actualizado_en = now()
    FROM planilla.descuentos_programados previo
   WHERE previo.id = d.id
     AND d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND d.estado = 'terminado'
     AND (d.causa_del_cierre = 'planilla' AND d.cubierto_en_planilla_id = planilla
       OR ((d.causa_del_cierre = 'abono'
            OR (d.causa_del_cierre = 'planilla' AND NOT planilla.cerrado_por_finiquito(d.id)
                AND d.monto_total > (
                  SELECT coalesce(sum(l.monto), 0)
                    FROM planilla.lineas_de_recibo l
                    JOIN planilla.recibos rc ON rc.id = l.recibo_id
                    JOIN planilla.planillas p ON p.id = rc.planilla_id
                   WHERE l.descuento_programado_id = d.id AND rc.vigente AND p.id <> planilla
                     AND p.estado IN ('aprobada', 'pagada'))
                  + (SELECT coalesce(sum(CASE a.tipo WHEN 'abono' THEN a.monto ELSE -a.monto END), 0)
                       FROM planilla.abonos_y_reintegros a
                      WHERE a.descuento_id = d.id AND a.estado = 'vigente')))
           AND EXISTS (
             SELECT 1 FROM planilla.lineas_de_recibo l
               JOIN planilla.recibos rc ON rc.id = l.recibo_id
              WHERE l.descuento_programado_id = d.id AND rc.planilla_id = planilla)))
  RETURNING d.id, planilla.foto_de_descuento(previo);
$$;--> statement-breakpoint

-- Cada línea de una planilla con su descuento (el suyo o, en una novedad, el de la condonación o el reintegro que la puso),
-- sin depender del alcance de quien aprueba: reemplaza a `descuentos_de_la_planilla` en el evento para Contabilidad.
CREATE FUNCTION planilla.descuentos_de_las_lineas(planilla uuid)
RETURNS TABLE (linea_id uuid, descuento_id uuid, clase text, beneficiario_tercero_id uuid)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT l.id, d.id, d.clase, d.beneficiario_tercero_id
    FROM planilla.recibos rc
    JOIN planilla.lineas_de_recibo l ON l.recibo_id = rc.id
    LEFT JOIN planilla.novedades n ON n.id = l.novedad_id AND n.origen = 'descuentos'
    LEFT JOIN planilla.condonaciones c ON c.id = n.documento_de_origen_id
    LEFT JOIN planilla.abonos_y_reintegros a ON a.id = n.documento_de_origen_id
    JOIN planilla.descuentos_programados d ON d.id = coalesce(l.descuento_programado_id, c.descuento_id, a.descuento_id)
   WHERE rc.planilla_id = planilla
     AND rc.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.descuentos_de_las_lineas(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.descuentos_de_las_lineas(uuid) TO arrancar_app;--> statement-breakpoint
DROP FUNCTION planilla.descuentos_de_la_planilla(uuid);
