-- PL-8d, hallazgos de las revisiones (docs/modulos/diseno-planilla.md §37.17 y §37.18). Corre como el dueño de la base. Las funciones siguen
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

-- La condición de la persona que rige en una fecha (la última vigente desde antes; si no hay, la primera). Solo la usa la función
-- de abajo: sin `execute` para nadie más.
CREATE FUNCTION planilla.condicion_de_la_persona_en(persona uuid, dia date)
RETURNS TABLE (grupo uuid, localidad uuid)
LANGUAGE sql
STABLE
SET search_path = pg_catalog, planilla
AS $$
  SELECT co.grupo_de_pago_id, co.localidad_id
    FROM planilla.condiciones co
    JOIN planilla.relaciones_laborales r ON r.id = co.relacion_id
   WHERE r.trabajador_id = persona
     AND co.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
   ORDER BY (co.vigente_desde <= dia) DESC, CASE WHEN co.vigente_desde <= dia THEN co.vigente_desde END DESC, co.vigente_desde
   LIMIT 1;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.condicion_de_la_persona_en(uuid, date) FROM PUBLIC;--> statement-breakpoint

-- La única regla de la fecha de las novedades de descuentos (§37.18, decisión 1). Vale para las vigentes que ninguna planilla
-- aprobada tomó; repetirla da el mismo resultado.
--  · Con relación abierta: la mayor entre la suya, el inicio de esa relación y el día siguiente a la última ordinaria aprobada
--    del grupo.
--  · Sin relación abierta: lo anterior, sin pasar del último día de la relación.
--  · Con dos relaciones por liquidar: no pasa del fin de la primera que la contiene.
--  · Recontratada con el finiquito de la relación anterior pendiente (la novedad es de ella, por su fecha o por la de su
--    descuento): no pasa del fin de esa relación. Con `liquida_fuera` (la empresa liquida fuera de Arrancar) no aplica.
-- El grupo y la localidad salen de la condición que rige en la fecha ya movida. Si cambian la fecha o el grupo, deja de
-- estar tomada: la planilla calculada que la tenía debe volver a calcularse. Las dos del par se mueven juntas.
CREATE FUNCTION planilla.ubicar_novedades_de_descuentos(trabajador uuid, liquida_fuera boolean)
RETURNS void
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  WITH relaciones AS (
    SELECT r.fecha_de_inicio, r.fecha_de_fin,
           r.fecha_de_fin IS NOT NULL AND NOT EXISTS (
             SELECT 1 FROM planilla.recibos rc
               JOIN planilla.planillas p ON p.id = rc.planilla_id
              WHERE rc.relacion_id = r.id AND rc.vigente AND p.tipo = 'finiquito' AND p.estado IN ('aprobada', 'pagada'))
             AS por_liquidar
      FROM planilla.relaciones_laborales r
     WHERE r.trabajador_id = trabajador AND r.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
  ), limites AS (
    SELECT max(fecha_de_inicio) FILTER (WHERE fecha_de_fin IS NULL) AS inicio_abierta,
           max(fecha_de_fin) AS ultimo_fin,
           max(fecha_de_fin) FILTER (WHERE por_liquidar) AS fin_por_liquidar
      FROM relaciones
  ), pendientes AS (
    SELECT n.id, n.fecha,
           CASE WHEN l.inicio_abierta IS NULL THEN coalesce(
                  (SELECT min(x.fecha_de_fin) FROM relaciones x
                    WHERE NOT liquida_fuera AND x.por_liquidar AND x.fecha_de_fin >= n.fecha),
                  l.ultimo_fin)
                WHEN NOT liquida_fuera AND (n.fecha <= l.fin_por_liquidar OR d.fecha_de_inicio < l.inicio_abierta)
                  THEN l.fin_por_liquidar
           END AS tope,
           l.inicio_abierta
      FROM planilla.novedades n
     CROSS JOIN limites l
      LEFT JOIN planilla.condonaciones c ON c.id = n.documento_de_origen_id
      LEFT JOIN planilla.abonos_y_reintegros a ON a.id = n.documento_de_origen_id
      LEFT JOIN planilla.descuentos_programados d ON d.id = coalesce(c.descuento_id, a.descuento_id)
     WHERE n.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       AND n.trabajador_id = trabajador AND n.origen = 'descuentos' AND n.estado = 'vigente'
       AND NOT EXISTS (SELECT 1 FROM planilla.planillas p WHERE p.id = n.planilla_id AND p.estado IN ('aprobada', 'pagada'))
  ), aprobadas AS (
    SELECT p.grupo_de_pago_id AS grupo, max(p.hasta) + 1 AS siguiente
      FROM planilla.planillas p
     WHERE p.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       AND p.tipo = 'ordinaria' AND p.estado IN ('aprobada', 'pagada')
     GROUP BY p.grupo_de_pago_id
  ), primera AS (
    SELECT q.id, q.fecha, q.tope, q.inicio_abierta,
           least(greatest(q.fecha, q.inicio_abierta, ap.siguiente), q.tope) AS tentativa
      FROM pendientes q
     CROSS JOIN LATERAL planilla.condicion_de_la_persona_en(
             trabajador, least(greatest(q.fecha, q.inicio_abierta), q.tope)) c
      LEFT JOIN aprobadas ap ON ap.grupo = c.grupo
  ), fechadas AS (
    SELECT q.id, least(greatest(q.fecha, q.inicio_abierta, ap.siguiente), q.tope) AS fecha
      FROM primera q
     CROSS JOIN LATERAL planilla.condicion_de_la_persona_en(trabajador, q.tentativa) c
      LEFT JOIN aprobadas ap ON ap.grupo = c.grupo
  )
  UPDATE planilla.novedades n
     SET grupo_de_pago_id = c.grupo, localidad_id = c.localidad, fecha = f.fecha,
         planilla_id = CASE WHEN n.fecha <> f.fecha OR n.grupo_de_pago_id <> c.grupo THEN NULL ELSE n.planilla_id END,
         actualizado_en = now()
    FROM fechadas f
   CROSS JOIN LATERAL planilla.condicion_de_la_persona_en(trabajador, f.fecha) c
   WHERE n.id = f.id AND (n.fecha <> f.fecha OR n.grupo_de_pago_id <> c.grupo OR n.localidad_id <> c.localidad);
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.ubicar_novedades_de_descuentos(uuid, boolean) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.ubicar_novedades_de_descuentos(uuid, boolean) TO arrancar_app;--> statement-breakpoint

-- ¿La persona tiene una condonación o un reintegro por aplicar? Para el aviso al terminar, aunque quien termina no vea el grupo.
CREATE FUNCTION planilla.hay_novedades_de_descuentos_pendientes(trabajador uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT EXISTS (
    SELECT 1 FROM planilla.novedades n
     WHERE n.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       AND n.trabajador_id = trabajador AND n.origen = 'descuentos' AND n.estado = 'vigente'
       AND NOT EXISTS (SELECT 1 FROM planilla.planillas p WHERE p.id = n.planilla_id AND p.estado IN ('aprobada', 'pagada')));
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.hay_novedades_de_descuentos_pendientes(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.hay_novedades_de_descuentos_pendientes(uuid) TO arrancar_app;--> statement-breakpoint

-- Las novedades de descuentos que la planilla dejaría sin tomar, por persona. En la ordinaria y la complementaria, las del
-- grupo y el período. En el finiquito, las de la relación que liquida, sin mirar el grupo ni el rango de la planilla.
CREATE FUNCTION planilla.novedades_de_descuentos_por_tomar(planilla uuid)
RETURNS TABLE (trabajador_id uuid)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT n.trabajador_id
    FROM planilla.planillas p
    JOIN planilla.novedades n ON n.empresa_id = p.empresa_id
   WHERE p.id = planilla
     AND p.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND n.origen = 'descuentos' AND n.estado = 'vigente'
     AND CASE WHEN p.tipo = 'finiquito' THEN
           n.planilla_id IS DISTINCT FROM p.id
           AND NOT EXISTS (SELECT 1 FROM planilla.planillas t WHERE t.id = n.planilla_id AND t.estado IN ('aprobada', 'pagada'))
           AND EXISTS (
             SELECT 1 FROM planilla.recibos rc
               JOIN planilla.relaciones_laborales r ON r.id = rc.relacion_id
              WHERE rc.planilla_id = p.id AND rc.trabajador_id = n.trabajador_id AND rc.vigente
                AND n.fecha <= r.fecha_de_fin
                AND NOT EXISTS (SELECT 1 FROM planilla.relaciones_laborales previa
                                 WHERE previa.empresa_id = r.empresa_id AND previa.trabajador_id = r.trabajador_id
                                   AND previa.fecha_de_fin < r.fecha_de_inicio AND n.fecha <= previa.fecha_de_fin))
         ELSE
           n.planilla_id IS NULL AND n.grupo_de_pago_id = p.grupo_de_pago_id AND n.fecha BETWEEN p.desde AND p.hasta
           AND EXISTS (SELECT 1 FROM planilla.recibos rc
                        WHERE rc.planilla_id = p.id AND rc.trabajador_id = n.trabajador_id AND rc.vigente)
         END;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.novedades_de_descuentos_por_tomar(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.novedades_de_descuentos_por_tomar(uuid) TO arrancar_app;--> statement-breakpoint

CREATE OR REPLACE FUNCTION planilla.novedades_de_descuentos_sin_tomar(planilla uuid)
RETURNS bigint
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT count(*) FROM planilla.novedades_de_descuentos_por_tomar(planilla);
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
