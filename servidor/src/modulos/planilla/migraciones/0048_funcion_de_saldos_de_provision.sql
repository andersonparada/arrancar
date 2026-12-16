-- PL-CT (docs/modulos/diseno-planilla.md §9.3 y §29): el saldo acreedor de cada provisión por relación y tipo a una fecha =
-- saldo inicial de la carga (si el corte es de esa fecha o anterior) + devengos − cargos − liberaciones, con las reversas
-- de las planillas anuladas. La usan Planilla al aprobar (el cargo de C2), la apertura de Contabilidad y la cuadratura.
-- La empresa sale de `app.empresa_id`, nunca de un parámetro; `relaciones` nulo trae todas; no devuelve saldos en cero.
CREATE FUNCTION planilla.saldos_de_provision(relaciones uuid[], al date)
RETURNS TABLE (relacion_id uuid, trabajador_id uuid, tercero_id uuid, tipo text, saldo numeric)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  WITH empresa AS (SELECT nullif(current_setting('app.empresa_id', true), '')::uuid AS id),
  base AS (
    SELECT s.relacion_id, s.trabajador_id, 'aguinaldo'::text AS tipo, s.provision_aguinaldo AS monto
      FROM planilla.saldos_iniciales s, empresa e WHERE s.empresa_id = e.id AND s.fecha_de_corte <= al
    UNION ALL
    SELECT s.relacion_id, s.trabajador_id, 'bono_14', s.provision_bono14
      FROM planilla.saldos_iniciales s, empresa e WHERE s.empresa_id = e.id AND s.fecha_de_corte <= al
    UNION ALL
    SELECT s.relacion_id, s.trabajador_id, 'vacaciones', s.provision_vacaciones
      FROM planilla.saldos_iniciales s, empresa e WHERE s.empresa_id = e.id AND s.fecha_de_corte <= al
    UNION ALL
    SELECT s.relacion_id, s.trabajador_id, 'indemnizacion', s.provision_indemnizacion
      FROM planilla.saldos_iniciales s, empresa e WHERE s.empresa_id = e.id AND s.fecha_de_corte <= al
    UNION ALL
    SELECT m.relacion_id, r.trabajador_id, m.tipo,
           CASE WHEN (m.clase = 'devengo') <> m.reversa THEN m.monto ELSE -m.monto END
      FROM planilla.movimientos_de_provision m
      JOIN planilla.relaciones_laborales r ON r.id = m.relacion_id AND r.empresa_id = m.empresa_id, empresa e
     WHERE m.empresa_id = e.id AND m.fecha <= al
  )
  SELECT b.relacion_id, b.trabajador_id, t.tercero_id, b.tipo, sum(b.monto)
    FROM base b
    JOIN planilla.trabajadores t ON t.id = b.trabajador_id
   WHERE relaciones IS NULL OR b.relacion_id = ANY (relaciones)
   GROUP BY b.relacion_id, b.trabajador_id, t.tercero_id, b.tipo
  HAVING sum(b.monto) <> 0;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.saldos_de_provision(uuid[], date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.saldos_de_provision(uuid[], date) TO arrancar_app;
