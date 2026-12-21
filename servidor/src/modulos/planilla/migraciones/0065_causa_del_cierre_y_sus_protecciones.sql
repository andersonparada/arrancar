-- PL-8d (docs/modulos/diseno-planilla.md §37.14): la causa del cierre de un descuento es la única fuente para saber si se
-- puede reabrir. Corre como el dueño de la base. Estas funciones también las puede reemplazar PL-8f (finiquito): quien una en
-- segundo lugar junta las versiones a mano en su propia migración (§37.2 punto 3), y el finiquito cierra con la causa
-- `finiquito`.

-- Lo escrito de un descuento ya aplicado no cambia: la causa del cierre y el abono que lo cerró acompañan al estado. Va antes
-- del relleno, que también las toca.
CREATE OR REPLACE FUNCTION planilla.proteger_descuento_aplicado()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
DECLARE
  libres text[] := ARRAY['estado', 'motivo', 'cubierto_en_planilla_id', 'localidad_id', 'grupo_de_pago_id',
                         'causa_del_cierre', 'abono_que_cerro_id', 'actualizado_en', 'actualizado_por'];
BEGIN
  IF (to_jsonb(NEW) - libres) = (to_jsonb(OLD) - libres) AND NOT (NEW.estado = 'anulado' AND OLD.estado <> 'anulado') THEN
    RETURN NEW;
  END IF;
  IF planilla.descuento_aplicado(OLD.id) THEN
    RAISE EXCEPTION 'descuento_con_aplicaciones' USING ERRCODE = 'AR010';
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint

-- Relleno de los descuentos ya cerrados: una planilla que los cubrió, una anulación, una condonación registrada en la
-- auditoría (la entrada `cerrar` con el saldo condonado), un abono vigente que dejó el saldo en cero, o un cierre a mano sin
-- saldo que perdonar. Lo que no encaja queda como `manual`, que nunca se reabre.
UPDATE planilla.descuentos_programados d
   SET causa_del_cierre = CASE
         WHEN d.cubierto_en_planilla_id IS NOT NULL THEN 'planilla'
         WHEN d.estado = 'anulado' THEN 'anulacion'
         WHEN EXISTS (
           SELECT 1 FROM core.auditoria a
            WHERE a.recurso = 'planilla.descuentos' AND a.registro_id = d.id::text AND a.accion = 'cerrar'
              AND (a.anterior ->> 'saldoCondonadoCentavos' IS NOT NULL OR a.anterior ->> 'saldoDesconocido' IS NOT NULL))
           THEN 'condonacion'
         WHEN EXISTS (
           SELECT 1 FROM planilla.abonos_y_reintegros b
            WHERE b.descuento_id = d.id AND b.estado = 'vigente' AND b.termino_el_descuento) THEN 'abono'
         ELSE 'manual'
       END
 WHERE d.estado IN ('terminado', 'anulado');--> statement-breakpoint

UPDATE planilla.descuentos_programados d
   SET abono_que_cerro_id = (
         SELECT b.id FROM planilla.abonos_y_reintegros b
          WHERE b.descuento_id = d.id AND b.estado = 'vigente' AND b.termino_el_descuento
          ORDER BY b.fecha DESC, b.creado_en DESC LIMIT 1)
 WHERE d.causa_del_cierre = 'abono';--> statement-breakpoint

-- La causa se llena si y solo si el descuento está cerrado y cada causa lleva lo suyo.
ALTER TABLE "planilla"."descuentos_programados" ADD CONSTRAINT "descuentos_causa_valida"
  CHECK ("causa_del_cierre" IS NULL OR "causa_del_cierre" IN ('abono', 'planilla', 'condonacion', 'anulacion', 'finiquito', 'manual'));--> statement-breakpoint
ALTER TABLE "planilla"."descuentos_programados" ADD CONSTRAINT "descuentos_causa_si_cerrado"
  CHECK (("estado" IN ('terminado', 'anulado')) = ("causa_del_cierre" IS NOT NULL));--> statement-breakpoint
ALTER TABLE "planilla"."descuentos_programados" ADD CONSTRAINT "descuentos_causa_y_estado"
  CHECK (("estado" = 'anulado') = ("causa_del_cierre" IS NOT DISTINCT FROM 'anulacion'));--> statement-breakpoint
ALTER TABLE "planilla"."descuentos_programados" ADD CONSTRAINT "descuentos_causa_de_planilla"
  CHECK (("causa_del_cierre" IS NOT DISTINCT FROM 'planilla') = ("cubierto_en_planilla_id" IS NOT NULL));--> statement-breakpoint
ALTER TABLE "planilla"."descuentos_programados" ADD CONSTRAINT "descuentos_causa_de_abono"
  CHECK (("causa_del_cierre" IS NOT DISTINCT FROM 'abono') = ("abono_que_cerro_id" IS NOT NULL));--> statement-breakpoint
ALTER TABLE "planilla"."descuentos_programados" ADD CONSTRAINT "descuentos_abono_que_cerro_fk"
  FOREIGN KEY ("abono_que_cerro_id") REFERENCES "planilla"."abonos_y_reintegros"("id");--> statement-breakpoint

-- La causa solo cambia junto con el estado, y un descuento cerrado solo se reabre si su causa lo permite (un abono o una
-- planilla): una condonación, una anulación, un finiquito o un cierre a mano nunca se deshacen como efecto de otra acción.
-- Revisa la causa antes de la reapertura. Un cierre por abono apunta a un abono vigente de ese mismo descuento.
CREATE FUNCTION planilla.proteger_causa_del_cierre()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
BEGIN
  IF NEW.estado = OLD.estado THEN
    IF NEW.causa_del_cierre IS DISTINCT FROM OLD.causa_del_cierre
       OR NEW.abono_que_cerro_id IS DISTINCT FROM OLD.abono_que_cerro_id THEN
      RAISE EXCEPTION 'causa_del_cierre_fija' USING ERRCODE = 'AR010';
    END IF;
    RETURN NEW;
  END IF;
  IF OLD.estado IN ('terminado', 'anulado')
     AND NOT (OLD.estado = 'terminado' AND NEW.estado = 'vigente' AND OLD.causa_del_cierre IN ('abono', 'planilla')) THEN
    RAISE EXCEPTION 'descuento_cerrado_no_se_reabre' USING ERRCODE = 'AR010';
  END IF;
  IF NEW.causa_del_cierre = 'abono' AND NOT EXISTS (
       SELECT 1 FROM planilla.abonos_y_reintegros b
        WHERE b.id = NEW.abono_que_cerro_id AND b.descuento_id = NEW.id AND b.estado = 'vigente') THEN
    RAISE EXCEPTION 'causa_del_cierre_sin_abono' USING ERRCODE = 'AR010';
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.proteger_causa_del_cierre() FROM PUBLIC;--> statement-breakpoint
CREATE TRIGGER proteger_causa_del_cierre BEFORE UPDATE ON "planilla"."descuentos_programados"
  FOR EACH ROW EXECUTE FUNCTION planilla.proteger_causa_del_cierre();--> statement-breakpoint

-- Al aprobar una planilla, los descuentos que quedaron cubiertos se terminan con la causa `planilla`.
CREATE OR REPLACE FUNCTION planilla.terminar_descuentos_cubiertos(planilla uuid)
RETURNS TABLE (descuento_id uuid)
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  UPDATE planilla.descuentos_programados d
     SET estado = 'terminado', cubierto_en_planilla_id = planilla, causa_del_cierre = 'planilla',
         abono_que_cerro_id = NULL, actualizado_en = now()
   WHERE d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND d.estado = 'vigente'
     AND d.monto_total IS NOT NULL
     AND EXISTS (
       SELECT 1 FROM planilla.lineas_de_recibo l
         JOIN planilla.recibos rc ON rc.id = l.recibo_id
        WHERE l.descuento_programado_id = d.id AND rc.planilla_id = planilla AND rc.vigente)
     AND d.monto_total <= (
       SELECT coalesce(sum(l.monto), 0)
         FROM planilla.lineas_de_recibo l
         JOIN planilla.recibos rc ON rc.id = l.recibo_id
         JOIN planilla.planillas p ON p.id = rc.planilla_id
        WHERE l.descuento_programado_id = d.id AND rc.vigente AND p.estado IN ('aprobada', 'pagada'))
       + (SELECT coalesce(sum(CASE a.tipo WHEN 'abono' THEN a.monto ELSE -a.monto END), 0)
            FROM planilla.abonos_y_reintegros a
           WHERE a.descuento_id = d.id AND a.estado = 'vigente')
  RETURNING d.id;
$$;--> statement-breakpoint

-- Al anular una planilla vuelven a vigente solo los descuentos que cerró una planilla o un abono (la causa, no la marca del
-- abono). Uno que se cerró después por otro camino no se reabre: antes, la aplicación rechaza la anulación con
-- `hay_descuentos_cerrados_despues_de`.
CREATE OR REPLACE FUNCTION planilla.reabrir_descuentos_cubiertos(planilla uuid)
RETURNS TABLE (descuento_id uuid)
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  UPDATE planilla.descuentos_programados d
     SET estado = 'vigente', cubierto_en_planilla_id = NULL, causa_del_cierre = NULL, abono_que_cerro_id = NULL,
         actualizado_en = now()
   WHERE d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND d.estado = 'terminado'
     AND (d.causa_del_cierre = 'planilla' AND d.cubierto_en_planilla_id = planilla
       OR (d.causa_del_cierre = 'abono'
           AND EXISTS (
             SELECT 1 FROM planilla.lineas_de_recibo l
               JOIN planilla.recibos rc ON rc.id = l.recibo_id
              WHERE l.descuento_programado_id = d.id AND rc.planilla_id = planilla)))
  RETURNING d.id;
$$;--> statement-breakpoint

-- ¿Algún descuento con líneas de esa planilla se cerró después por condonación, anulación o finiquito? Se miran todos los
-- recibos: al anular, ya no valen (`vigente` en falso).
CREATE FUNCTION planilla.hay_descuentos_cerrados_despues_de(planilla uuid)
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
       AND d.causa_del_cierre IN ('condonacion', 'anulacion', 'finiquito')
       AND EXISTS (
         SELECT 1 FROM planilla.lineas_de_recibo l
           JOIN planilla.recibos rc ON rc.id = l.recibo_id
          WHERE l.descuento_programado_id = d.id AND rc.planilla_id = planilla));
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.hay_descuentos_cerrados_despues_de(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.hay_descuentos_cerrados_despues_de(uuid) TO arrancar_app;
