-- PL-CT, revisión de Opus (docs/modulos/diseno-planilla.md §34, respuesta del representante del 2026-12-15, punto 2):
-- el saldo inicial cuyo corte cae dentro del período de cómputo del aguinaldo o del Bono 14 cuenta como devengado de ese
-- período (si no, «liberar al pagar» daba por completo un pago parcial), y el saldo inicial posterior al cierre del período
-- cerrado no entra en el saldo de ese período (pertenece al período abierto, igual que su devengo). Mismo contrato que la 0047.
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
    SELECT p.pedida, s.tipo, s.monto, 'inicial'::text AS clase, s.fecha_de_corte AS fecha
      FROM pedidas p
      JOIN (
        SELECT empresa_id, relacion_id, fecha_de_corte, 'aguinaldo'::text AS tipo, provision_aguinaldo AS monto
          FROM planilla.saldos_iniciales
        UNION ALL
        SELECT empresa_id, relacion_id, fecha_de_corte, 'bono_14', provision_bono14 FROM planilla.saldos_iniciales
        UNION ALL
        SELECT empresa_id, relacion_id, fecha_de_corte, 'vacaciones', provision_vacaciones FROM planilla.saldos_iniciales
        UNION ALL
        SELECT empresa_id, relacion_id, fecha_de_corte, 'indemnizacion', provision_indemnizacion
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
