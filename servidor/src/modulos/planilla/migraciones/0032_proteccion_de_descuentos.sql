-- PL-8 (docs/modulos/diseno-planilla.md §3.10, §5.18 y §23.3): lo que Drizzle no expresa de los descuentos programados.
-- Corre como el dueño de la base. Las funciones son `security definer`: suman las líneas de todas las planillas de la persona
-- aunque quien calcula no vea su grupo o su localidad (si no, un descuento se descontaría de más), la empresa sale de
-- `app.empresa_id` y devuelven solo números o ids.

-- La base embargable de los conceptos que ya existen sale de su naturaleza (PE-3, P-30): salario, horas extra, comisión,
-- vacaciones y bonificación voluntaria. Las líneas de planillas ya aprobadas no se reescriben: son historia y ningún
-- embargo las lee.
UPDATE "planilla"."conceptos" SET "afecta_base_embargable" = true
 WHERE "naturaleza" IN ('salario_ordinario', 'salario_extraordinario', 'comision', 'vacaciones_gozadas', 'vacaciones_compensadas', 'bonificacion_voluntaria');--> statement-breakpoint

-- Lo descontado de cada descuento por las otras planillas de las personas: lo aprobado (el saldo) y lo del mes (el tope de
-- `monto_mensual`, con las planillas calculadas o aprobadas que no se anularon).
CREATE FUNCTION planilla.descontado_de_los_descuentos(planilla uuid, trabajadores uuid[], desde date, hasta date)
RETURNS TABLE (descuento_id uuid, aprobado numeric, en_el_mes numeric)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT l.descuento_programado_id,
         coalesce(sum(l.monto) FILTER (WHERE p.estado IN ('aprobada', 'pagada')), 0),
         coalesce(sum(l.monto) FILTER (WHERE rc.periodo_hasta BETWEEN desde AND hasta), 0)
    FROM planilla.lineas_de_recibo l
    JOIN planilla.recibos rc ON rc.id = l.recibo_id
    JOIN planilla.planillas p ON p.id = rc.planilla_id
   WHERE l.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND rc.trabajador_id = ANY (trabajadores)
     AND rc.planilla_id <> planilla
     AND rc.vigente
     AND l.descuento_programado_id IS NOT NULL
   GROUP BY l.descuento_programado_id;
$$;--> statement-breakpoint

-- ¿Alguna planilla aprobada o pagada ya descontó este descuento?
CREATE FUNCTION planilla.descuento_aplicado(descuento uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT EXISTS (
    SELECT 1
      FROM planilla.lineas_de_recibo l
      JOIN planilla.recibos rc ON rc.id = l.recibo_id
      JOIN planilla.planillas p ON p.id = rc.planilla_id
     WHERE l.descuento_programado_id = descuento
       AND l.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       AND rc.vigente
       AND p.estado IN ('aprobada', 'pagada'));
$$;--> statement-breakpoint

-- Lo escrito de un descuento ya aplicado no cambia, ni se anula: solo se termina (el estado, el motivo y la planilla que lo
-- cubrió son lo único libre). El SQLSTATE `AR010` lo traduce `errores-de-protecciones.ts`.
CREATE FUNCTION planilla.proteger_descuento_aplicado()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
DECLARE
  libres text[] := ARRAY['estado', 'motivo', 'cubierto_en_planilla_id', 'actualizado_en', 'actualizado_por'];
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
REVOKE EXECUTE ON FUNCTION planilla.proteger_descuento_aplicado() FROM PUBLIC;--> statement-breakpoint
CREATE TRIGGER proteger_descuento_aplicado BEFORE UPDATE ON "planilla"."descuentos_programados"
  FOR EACH ROW EXECUTE FUNCTION planilla.proteger_descuento_aplicado();--> statement-breakpoint

-- Al aprobar una planilla, los descuentos con monto total que ya quedaron cubiertos pasan a `terminado` y guardan qué
-- planilla los cubrió; al anularla, vuelven a vigente. Devuelven los ids para dejar el rastro en la auditoría.
CREATE FUNCTION planilla.terminar_descuentos_cubiertos(planilla uuid)
RETURNS TABLE (descuento_id uuid)
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  UPDATE planilla.descuentos_programados d
     SET estado = 'terminado', cubierto_en_planilla_id = planilla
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
  RETURNING d.id;
$$;--> statement-breakpoint
CREATE FUNCTION planilla.reabrir_descuentos_cubiertos(planilla uuid)
RETURNS TABLE (descuento_id uuid)
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  UPDATE planilla.descuentos_programados d
     SET estado = 'vigente', cubierto_en_planilla_id = NULL
   WHERE d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND d.cubierto_en_planilla_id = planilla
  RETURNING d.id;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.descontado_de_los_descuentos(uuid, uuid[], date, date) FROM PUBLIC;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.descuento_aplicado(uuid) FROM PUBLIC;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.terminar_descuentos_cubiertos(uuid) FROM PUBLIC;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.reabrir_descuentos_cubiertos(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.descontado_de_los_descuentos(uuid, uuid[], date, date) TO arrancar_app;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.descuento_aplicado(uuid) TO arrancar_app;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.terminar_descuentos_cubiertos(uuid) TO arrancar_app;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.reabrir_descuentos_cubiertos(uuid) TO arrancar_app;--> statement-breakpoint

-- Los descuentos son órdenes judiciales o dinero del trabajador: su rastro se conserva mientras exista la empresa.
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES
  ('planilla.descuentos', 'Un embargo es una orden judicial y un anticipo o préstamo, dinero del trabajador; su rastro se conserva mientras exista la empresa (Código de Trabajo, arts. 61, 96 y 97)')
ON CONFLICT DO NOTHING;
