-- PL-CT, revisión de Opus (docs/modulos/diseno-planilla.md §34, respuesta del representante del 2026-12-16, punto 4): lo que se
-- debía del período anterior en la fecha del corte (`*_pendiente_periodo_anterior`) se suma aparte de la provisión del saldo
-- inicial. `provision_aguinaldo` y `provision_bono14` son solo lo devengado del período en curso hasta el corte; el pendiente
-- pertenece al último período cerrado a esa fecha (su cierre es la fecha del movimiento), así que con un corte del 31-12 el pago
-- de enero lo encuentra como saldo y como devengado del período cerrado y no va todo al gasto. Mismo contrato que la 0050.
CREATE OR REPLACE FUNCTION planilla.saldos_de_provision(
  relaciones uuid[],
  al date,
  corte_de_aguinaldo date DEFAULT NULL,
  corte_de_bono14 date DEFAULT NULL,
  de_cadena boolean DEFAULT false,
  solo_contables boolean DEFAULT false
)
RETURNS TABLE (
  relacion_id uuid, trabajador_id uuid, tercero_id uuid, tipo text, saldo numeric,
  antiguedad_desde date, fecha_de_fin date, causa_de_fin text, tipo_de_contrato text,
  miembros_de_la_cadena integer, con_cargos boolean, con_finiquito boolean,
  devengado_del_periodo numeric, pagado_del_periodo numeric
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  WITH empresa AS (SELECT nullif(current_setting('app.empresa_id', true), '')::uuid AS id),
  pedidas AS (
    SELECT r.id AS pedida, c.id AS miembro
      FROM planilla.relaciones_laborales r
      JOIN empresa e ON e.id = r.empresa_id
      JOIN planilla.relaciones_laborales c
        ON c.empresa_id = r.empresa_id AND c.trabajador_id = r.trabajador_id
       AND (c.id = r.id
            OR (de_cadena AND c.antiguedad_desde = r.antiguedad_desde AND c.fecha_de_inicio <= r.fecha_de_inicio
                AND NOT EXISTS (SELECT 1 FROM planilla.recibos rc
                                 WHERE rc.relacion_id = c.id AND rc.tipo_de_planilla = 'finiquito' AND rc.vigente)))
     WHERE relaciones IS NULL OR r.id = ANY (relaciones)
  ),
  base AS (
    SELECT p.pedida, s.tipo, s.monto, 'inicial'::text AS clase, s.fecha AS fecha
      FROM pedidas p
      JOIN (
        SELECT empresa_id, relacion_id, fecha_de_corte, 'aguinaldo'::text AS tipo, provision_aguinaldo AS monto,
               fecha_de_corte AS fecha
          FROM planilla.saldos_iniciales
        UNION ALL
        SELECT empresa_id, relacion_id, fecha_de_corte, 'bono_14', provision_bono14, fecha_de_corte
          FROM planilla.saldos_iniciales
        UNION ALL
        SELECT empresa_id, relacion_id, fecha_de_corte, 'vacaciones', provision_vacaciones, fecha_de_corte
          FROM planilla.saldos_iniciales
        UNION ALL
        SELECT empresa_id, relacion_id, fecha_de_corte, 'indemnizacion', provision_indemnizacion, fecha_de_corte
          FROM planilla.saldos_iniciales
        UNION ALL
        -- lo pendiente del período anterior: del último cierre (30-11 o 30-6) que ya había pasado en la fecha del corte
        SELECT empresa_id, relacion_id, fecha_de_corte, 'aguinaldo', aguinaldo_pendiente_periodo_anterior,
               CASE WHEN fecha_de_corte >= make_date(extract(year FROM fecha_de_corte)::int, 11, 30)
                    THEN make_date(extract(year FROM fecha_de_corte)::int, 11, 30)
                    ELSE make_date(extract(year FROM fecha_de_corte)::int - 1, 11, 30) END
          FROM planilla.saldos_iniciales
        UNION ALL
        SELECT empresa_id, relacion_id, fecha_de_corte, 'bono_14', bono14_pendiente_periodo_anterior,
               CASE WHEN fecha_de_corte >= make_date(extract(year FROM fecha_de_corte)::int, 6, 30)
                    THEN make_date(extract(year FROM fecha_de_corte)::int, 6, 30)
                    ELSE make_date(extract(year FROM fecha_de_corte)::int - 1, 6, 30) END
          FROM planilla.saldos_iniciales
      ) s ON s.relacion_id = p.miembro AND s.empresa_id = (SELECT id FROM empresa)
     WHERE s.fecha_de_corte <= al
    UNION ALL
    SELECT p.pedida, m.tipo,
           CASE WHEN (m.clase = 'devengo') <> m.reversa THEN m.monto ELSE -m.monto END, m.clase, m.fecha
      FROM pedidas p
      JOIN planilla.movimientos_de_provision m
        ON m.relacion_id = p.miembro AND m.empresa_id = (SELECT id FROM empresa)
     WHERE m.fecha <= al AND (NOT solo_contables OR m.contable)
  ),
  con_corte AS (
    SELECT b.*, CASE b.tipo WHEN 'aguinaldo' THEN corte_de_aguinaldo WHEN 'bono_14' THEN corte_de_bono14 END AS corte
      FROM base b
  ),
  saldos AS (
    SELECT b.pedida, b.tipo,
           coalesce(sum(b.monto) FILTER (WHERE b.clase NOT IN ('devengo', 'inicial') OR b.corte IS NULL OR b.fecha <= b.corte), 0) AS saldo,
           coalesce(sum(b.monto) FILTER (WHERE b.clase = 'cargo'), 0) <> 0 AS con_cargos,
           coalesce(sum(b.monto) FILTER (WHERE b.clase IN ('devengo', 'inicial') AND b.corte IS NOT NULL
                                           AND b.fecha > (b.corte - interval '1 year')::date AND b.fecha <= b.corte), 0)
             AS devengado,
           -coalesce(sum(b.monto) FILTER (WHERE b.clase = 'cargo' AND b.corte IS NOT NULL AND b.fecha > b.corte), 0)
             AS pagado
      FROM con_corte b
     GROUP BY b.pedida, b.tipo
  )
  SELECT s.pedida, r.trabajador_id, t.tercero_id, s.tipo, s.saldo,
         r.antiguedad_desde, r.fecha_de_fin, r.causa_de_fin, r.tipo_de_contrato,
         (SELECT count(*)::integer FROM pedidas q WHERE q.pedida = s.pedida), s.con_cargos,
         EXISTS (SELECT 1 FROM planilla.recibos rc
                  WHERE rc.relacion_id = s.pedida AND rc.tipo_de_planilla = 'finiquito' AND rc.vigente),
         s.devengado, s.pagado
    FROM saldos s
    JOIN planilla.relaciones_laborales r ON r.id = s.pedida
    JOIN planilla.trabajadores t ON t.id = r.trabajador_id
   WHERE s.saldo <> 0;
$$;
