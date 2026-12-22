-- PL-8d, hallazgos de la revisión (docs/modulos/diseno-planilla.md §37.17). Corre como el dueño de la base. Las funciones siguen
-- la regla de las anteriores: `security definer`, la empresa sale de `app.empresa_id` y devuelven solo marcas o números.

-- ¿El movimiento de Bancos respalda un abono o un reintegro vigente? Quien anula en Bancos puede no ver la localidad.
CREATE FUNCTION planilla.respalda_abono_o_reintegro(movimiento uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT EXISTS (
    SELECT 1 FROM planilla.abonos_y_reintegros a
     WHERE a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       AND a.movimiento_id = movimiento AND a.estado = 'vigente');
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.respalda_abono_o_reintegro(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.respalda_abono_o_reintegro(uuid) TO arrancar_app;--> statement-breakpoint

-- Las novedades de descuentos que ninguna planilla aprobada tomó van al grupo y la localidad de la condición que rige en su
-- fecha (las dos del par se mueven juntas: misma persona y fecha). La fecha se conserva; solo al cambiar de grupo, si cae en
-- un período ya aprobado del nuevo, pasa al día siguiente de su última ordinaria aprobada (sin pasar del fin de la relación).
-- La que cambia de grupo deja de estar tomada: la planilla calculada que la tenía debe volver a calcularse.
CREATE FUNCTION planilla.ubicar_novedades_de_descuentos(trabajador uuid)
RETURNS void
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  WITH pendientes AS (
    SELECT n.id, n.fecha, n.grupo_de_pago_id AS grupo_actual, c.grupo_de_pago_id AS grupo, c.localidad_id AS localidad
      FROM planilla.novedades n
     CROSS JOIN LATERAL (
       SELECT co.grupo_de_pago_id, co.localidad_id
         FROM planilla.condiciones co
         JOIN planilla.relaciones_laborales r ON r.id = co.relacion_id
        WHERE r.trabajador_id = n.trabajador_id AND co.empresa_id = n.empresa_id
        ORDER BY (co.vigente_desde <= n.fecha) DESC,
                 CASE WHEN co.vigente_desde <= n.fecha THEN co.vigente_desde END DESC, co.vigente_desde
        LIMIT 1) c
     WHERE n.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       AND n.trabajador_id = trabajador AND n.origen = 'descuentos' AND n.estado = 'vigente'
       AND NOT EXISTS (SELECT 1 FROM planilla.planillas p WHERE p.id = n.planilla_id AND p.estado IN ('aprobada', 'pagada'))
  ), fechadas AS (
    SELECT q.id, q.grupo, q.localidad, q.grupo <> q.grupo_actual AS cambia_de_grupo,
      CASE WHEN q.grupo = q.grupo_actual THEN q.fecha ELSE coalesce(least(
        greatest(q.fecha, (SELECT max(p.hasta) + 1 FROM planilla.planillas p
                            WHERE p.grupo_de_pago_id = q.grupo AND p.tipo = 'ordinaria' AND p.estado IN ('aprobada', 'pagada'))),
        (SELECT max(r.fecha_de_fin) FROM planilla.relaciones_laborales r
          WHERE r.trabajador_id = trabajador
            AND NOT EXISTS (SELECT 1 FROM planilla.relaciones_laborales a
                             WHERE a.trabajador_id = r.trabajador_id AND a.fecha_de_fin IS NULL))), q.fecha) END AS fecha
      FROM pendientes q
  )
  UPDATE planilla.novedades n
     SET grupo_de_pago_id = f.grupo, localidad_id = f.localidad, fecha = f.fecha,
         planilla_id = CASE WHEN f.cambia_de_grupo THEN NULL ELSE n.planilla_id END, actualizado_en = now()
    FROM fechadas f
   WHERE n.id = f.id AND (n.grupo_de_pago_id <> f.grupo OR n.localidad_id <> f.localidad);
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.ubicar_novedades_de_descuentos(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.ubicar_novedades_de_descuentos(uuid) TO arrancar_app;--> statement-breakpoint

-- Solo cuentan las que le tocan al grupo de la planilla.
CREATE OR REPLACE FUNCTION planilla.novedades_de_descuentos_sin_tomar(planilla uuid)
RETURNS bigint
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT count(*)
    FROM planilla.planillas p
    JOIN planilla.novedades n ON n.empresa_id = p.empresa_id AND n.grupo_de_pago_id = p.grupo_de_pago_id
                             AND n.fecha BETWEEN p.desde AND p.hasta
   WHERE p.id = planilla
     AND p.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND n.origen = 'descuentos' AND n.estado = 'vigente' AND n.planilla_id IS NULL
     AND EXISTS (
       SELECT 1 FROM planilla.recibos rc
        WHERE rc.planilla_id = p.id AND rc.trabajador_id = n.trabajador_id AND rc.vigente);
$$;--> statement-breakpoint

-- Las líneas de una novedad de descuento anulada, o que ya no es de esta planilla (se movió a otro grupo).
CREATE OR REPLACE FUNCTION planilla.lineas_de_novedades_de_descuentos_anuladas(planilla uuid)
RETURNS bigint
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT count(*)
    FROM planilla.recibos rc
    JOIN planilla.lineas_de_recibo l ON l.recibo_id = rc.id
    JOIN planilla.novedades n ON n.id = l.novedad_id AND n.empresa_id = rc.empresa_id
   WHERE rc.planilla_id = planilla
     AND rc.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND rc.vigente
     AND n.origen = 'descuentos' AND (n.estado = 'anulada' OR n.planilla_id IS DISTINCT FROM rc.planilla_id);
$$;--> statement-breakpoint

-- ¿Una planilla aprobada o pagada ya pagó la novedad? Aunque quien pregunta no vea ese grupo.
CREATE FUNCTION planilla.novedad_pagada(novedad uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT EXISTS (
    SELECT 1 FROM planilla.novedades n
      JOIN planilla.planillas p ON p.id = n.planilla_id
     WHERE n.id = novedad AND n.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       AND p.estado IN ('aprobada', 'pagada'));
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.novedad_pagada(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.novedad_pagada(uuid) TO arrancar_app;--> statement-breakpoint

-- Lo que la planilla paga como reintegro: no es costo de la empresa.
CREATE FUNCTION planilla.reintegros_de_la_planilla(planilla uuid)
RETURNS numeric
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT coalesce(sum(l.monto), 0)::numeric(14, 2)
    FROM planilla.recibos rc
    JOIN planilla.lineas_de_recibo l ON l.recibo_id = rc.id
   WHERE rc.planilla_id = planilla
     AND rc.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND l.naturaleza = 'reintegro_de_descuento';
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.reintegros_de_la_planilla(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.reintegros_de_la_planilla(uuid) TO arrancar_app;--> statement-breakpoint

-- Anular un anticipo pagado por Bancos reversa la entrega entera: con abonos, reintegros o condonaciones, el saldo del
-- trabajador no quedaría en cero.
CREATE FUNCTION planilla.proteger_anticipo_con_movimientos()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM planilla.abonos_y_reintegros a WHERE a.descuento_id = OLD.id AND a.estado = 'vigente') THEN
    RAISE EXCEPTION 'anticipo_con_abonos' USING ERRCODE = 'AR010';
  END IF;
  IF EXISTS (SELECT 1 FROM planilla.condonaciones c WHERE c.descuento_id = OLD.id) THEN
    RAISE EXCEPTION 'anticipo_con_condonacion' USING ERRCODE = 'AR010';
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.proteger_anticipo_con_movimientos() FROM PUBLIC;--> statement-breakpoint
CREATE TRIGGER proteger_anticipo_con_movimientos BEFORE UPDATE OF estado ON planilla.descuentos_programados
  FOR EACH ROW WHEN (NEW.estado = 'anulado' AND OLD.estado <> 'anulado' AND OLD.clase = 'anticipo' AND OLD.movimiento_id IS NOT NULL)
  EXECUTE FUNCTION planilla.proteger_anticipo_con_movimientos();
