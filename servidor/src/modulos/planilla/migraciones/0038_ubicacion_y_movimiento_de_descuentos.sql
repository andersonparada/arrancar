-- PL-8 (docs/modulos/diseno-planilla.md §5.18 y §31): el alcance de un descuento sigue a la condición de la persona, y lo que
-- una planilla ya tomó no puede cambiar sin que se sepa. Corre como el dueño de la base. Las funciones son `security definer`
-- (ven los descuentos aunque quien actúa no vea su localidad o su grupo), la empresa sale de `app.empresa_id` y devuelven
-- solo ids, estados o números.

-- Cuando la persona cambia de condición, sus descuentos pasan a la localidad y al grupo nuevos (como la ficha y las
-- relaciones): si no, un embargo quedaría fuera del alcance de quien calcula y no se retendría.
CREATE FUNCTION planilla.ubicar_descuentos_de(trabajador uuid, localidad uuid, grupo uuid)
RETURNS void
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  UPDATE planilla.descuentos_programados d
     SET localidad_id = localidad, grupo_de_pago_id = grupo
   WHERE d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND d.trabajador_id = trabajador
     AND (d.localidad_id <> localidad OR d.grupo_de_pago_id <> grupo);
$$;--> statement-breakpoint

-- La ubicación no es lo escrito de la orden: un descuento ya aplicado también se reubica.
CREATE OR REPLACE FUNCTION planilla.proteger_descuento_aplicado()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
DECLARE
  libres text[] := ARRAY['estado', 'motivo', 'cubierto_en_planilla_id', 'localidad_id', 'grupo_de_pago_id', 'actualizado_en', 'actualizado_por'];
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

-- Los anticipos que respaldan un movimiento de Bancos: quien anula el movimiento puede no ver la localidad de la persona.
CREATE FUNCTION planilla.descuentos_del_movimiento(movimiento uuid)
RETURNS TABLE (id uuid, estado text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT d.id, d.estado
    FROM planilla.descuentos_programados d
   WHERE d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND d.movimiento_id = movimiento;
$$;--> statement-breakpoint

-- ¿Cuántos descuentos cambiaron (se crearon, editaron, terminaron o anularon) después de calcular la planilla, entre los que
-- ella tomó o los que le tocaban? Una complementaria no descuenta.
CREATE FUNCTION planilla.descuentos_cambiados_tras_calcular(planilla uuid)
RETURNS bigint
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT count(*)
    FROM planilla.planillas p
    JOIN planilla.descuentos_programados d ON d.empresa_id = p.empresa_id
   WHERE p.id = planilla
     AND p.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND p.tipo <> 'complementaria'
     AND d.actualizado_en > p.calculada_en
     AND d.fecha_de_inicio <= p.hasta
     AND EXISTS (SELECT 1 FROM planilla.recibos rc
                  WHERE rc.planilla_id = p.id AND rc.trabajador_id = d.trabajador_id AND rc.vigente)
     AND (d.estado = 'vigente'
          OR EXISTS (SELECT 1 FROM planilla.lineas_de_recibo l
                       JOIN planilla.recibos rc ON rc.id = l.recibo_id
                      WHERE l.descuento_programado_id = d.id AND rc.planilla_id = p.id AND rc.vigente));
$$;--> statement-breakpoint

REVOKE EXECUTE ON FUNCTION planilla.ubicar_descuentos_de(uuid, uuid, uuid) FROM PUBLIC;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.descuentos_del_movimiento(uuid) FROM PUBLIC;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.descuentos_cambiados_tras_calcular(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.ubicar_descuentos_de(uuid, uuid, uuid) TO arrancar_app;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.descuentos_del_movimiento(uuid) TO arrancar_app;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.descuentos_cambiados_tras_calcular(uuid) TO arrancar_app;
