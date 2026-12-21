-- PL-8d (docs/modulos/diseno-planilla.md §37.4 y §37.6): el saldo de un descuento resta los abonos y suma los reintegros
-- vigentes. Corre como el dueño de la base. Las funciones siguen la regla de las anteriores: `security definer`, la empresa
-- sale de `app.empresa_id` y devuelven solo ids.
--
-- Estas dos funciones también las puede reemplazar PL-8f (finiquito): quien una en segundo lugar junta las dos versiones a
-- mano en su propia migración (§37.2 punto 3).

-- Termina los descuentos con monto total que la planilla aprobada acaba de cubrir. Cubrir cuenta lo aprobado, más los abonos
-- y menos los reintegros vigentes: sin eso, un anticipo con abono nunca llegaría a `terminado`.
CREATE OR REPLACE FUNCTION planilla.terminar_descuentos_cubiertos(planilla uuid)
RETURNS TABLE (descuento_id uuid)
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  UPDATE planilla.descuentos_programados d
     SET estado = 'terminado', cubierto_en_planilla_id = planilla, actualizado_en = now()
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

-- Al anular una planilla vuelven a vigente los descuentos que había cubierto y los que un abono terminó cuando esa planilla
-- ya los había descontado: al anularla, el saldo vuelve a ser mayor que cero. Al anular, los recibos de la planilla ya no
-- valen (`vigente` en falso), por eso aquí se miran todos.
CREATE OR REPLACE FUNCTION planilla.reabrir_descuentos_cubiertos(planilla uuid)
RETURNS TABLE (descuento_id uuid)
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  UPDATE planilla.descuentos_programados d
     SET estado = 'vigente', cubierto_en_planilla_id = NULL, actualizado_en = now()
   WHERE d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND (d.cubierto_en_planilla_id = planilla
       OR (d.estado = 'terminado'
           AND d.cubierto_en_planilla_id IS NULL
           AND EXISTS (
             SELECT 1 FROM planilla.abonos_y_reintegros a
              WHERE a.descuento_id = d.id AND a.estado = 'vigente' AND a.termino_el_descuento)
           AND EXISTS (
             SELECT 1 FROM planilla.lineas_de_recibo l
               JOIN planilla.recibos rc ON rc.id = l.recibo_id
              WHERE l.descuento_programado_id = d.id AND rc.planilla_id = planilla)))
  RETURNING d.id;
$$;--> statement-breakpoint

-- Un abono solo se hace a un anticipo o una deuda con el patrono vigente y un abono o reintegro anulado no vuelve a valer. El
-- SQLSTATE `AR010` lo traduce `errores-de-protecciones.ts`.
CREATE FUNCTION planilla.proteger_abono_o_reintegro()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF OLD.estado = 'anulado' AND NEW.estado <> 'anulado' THEN
      RAISE EXCEPTION 'abono_o_reintegro_anulado' USING ERRCODE = 'AR010';
    END IF;
    RETURN NEW;
  END IF;
  IF NEW.tipo = 'abono' AND NOT EXISTS (
       SELECT 1 FROM planilla.descuentos_programados d
        WHERE d.id = NEW.descuento_id AND d.clase IN ('anticipo', 'deuda_con_el_patrono') AND d.estado = 'vigente') THEN
    RAISE EXCEPTION 'abono_de_descuento_no_condonable' USING ERRCODE = 'AR010';
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.proteger_abono_o_reintegro() FROM PUBLIC;--> statement-breakpoint
CREATE TRIGGER proteger_abono_o_reintegro BEFORE INSERT OR UPDATE ON "planilla"."abonos_y_reintegros"
  FOR EACH ROW EXECUTE FUNCTION planilla.proteger_abono_o_reintegro();
