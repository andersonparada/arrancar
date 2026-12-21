-- PL-CT (docs/modulos/diseno-planilla.md §34, respuesta del representante del 2026-12-15): la función única del saldo de
-- provisión por relación y tipo reemplaza a la de la 0045 y suma lo que decidió la revisión:
--  * `de_cadena`: el saldo es el de toda la cadena de relaciones sin finiquito unidas por antigüedad (CT art. 26, §26.7),
--    igual que el cómputo del finiquito; cada fila sale con la relación pedida.
--  * `corte_de_aguinaldo` y `corte_de_bono14`: el devengo de esos tipos cuenta solo hasta el cierre de su período de
--    cómputo (30-11 y 30-06); los cargos y las liberaciones cuentan siempre (una planilla anulada deja de contar siempre,
--    porque su reversa conserva la fecha del original).
--  * `solo_contables`: ignora los movimientos que Contabilidad no registró (`registrar_provisiones` en falso).
-- Además de los saldos devuelve lo que Contabilidad y el cargo necesitan de cada relación: su terminación, el tamaño de
-- la cadena, si ya tuvo cargos y lo devengado y pagado del período cerrado. La empresa sale de `app.empresa_id`, nunca de
-- un parámetro; `relaciones` nulo trae todas; no devuelve saldos en cero.
DROP FUNCTION planilla.saldos_de_provision(uuid[], date);--> statement-breakpoint
CREATE FUNCTION planilla.saldos_de_provision(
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
           coalesce(sum(b.monto) FILTER (WHERE b.clase <> 'devengo' OR b.corte IS NULL OR b.fecha <= b.corte), 0) AS saldo,
           coalesce(sum(b.monto) FILTER (WHERE b.clase = 'cargo'), 0) <> 0 AS con_cargos,
           coalesce(sum(b.monto) FILTER (WHERE b.clase = 'devengo' AND b.corte IS NOT NULL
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
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.saldos_de_provision(uuid[], date, date, date, boolean, boolean) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.saldos_de_provision(uuid[], date, date, date, boolean, boolean) TO arrancar_app;
