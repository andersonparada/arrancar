-- PL-8d (E4, docs/modulos/diseno-planilla.md §37.15): la cuota laboral que asume el patrono (`igss_laboral_asumida`) entra completa
-- en lo laboral de la declaración del IGSS. Los permisos de la función no cambian.

CREATE OR REPLACE FUNCTION planilla.resumen_para_declarar(mes_declarado date)
RETURNS TABLE (
  trabajadores integer,
  base numeric,
  laboral numeric,
  patronal numeric,
  irtra numeric,
  intecap numeric,
  altas integer,
  bajas integer,
  afiliados_sin_numero integer,
  planillas_sin_aprobar integer
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  WITH e AS (SELECT nullif(current_setting('app.empresa_id', true), '')::uuid AS id),
  del_mes AS (
    SELECT r.id, r.trabajador_id, r.relacion_id, r.base_seguridad_social
      FROM planilla.recibos r
      JOIN planilla.planillas p ON p.id = r.planilla_id AND p.empresa_id = r.empresa_id
     WHERE r.empresa_id = (SELECT id FROM e)
       AND p.mes_de_seguridad_social = mes_declarado
       AND p.estado IN ('aprobada', 'pagada')
       AND r.vigente
       AND r.cotiza_igss
  ),
  cuotas AS (
    SELECT coalesce(sum(l.monto) FILTER (WHERE l.naturaleza IN ('igss_laboral', 'igss_laboral_asumida')), 0) AS laboral,
           coalesce(sum(l.monto) FILTER (WHERE l.naturaleza = 'igss_patronal'), 0) AS patronal,
           coalesce(sum(l.monto) FILTER (WHERE l.naturaleza = 'irtra'), 0) AS irtra,
           coalesce(sum(l.monto) FILTER (WHERE l.naturaleza = 'intecap'), 0) AS intecap
      FROM planilla.lineas_de_recibo l
     WHERE l.empresa_id = (SELECT id FROM e)
       AND l.recibo_id IN (SELECT id FROM del_mes)
  ),
  personas AS (
    SELECT DISTINCT d.trabajador_id, d.relacion_id FROM del_mes d
  )
  SELECT
    (SELECT count(DISTINCT trabajador_id) FROM personas)::integer,
    (SELECT coalesce(sum(base_seguridad_social), 0) FROM del_mes),
    c.laboral, c.patronal, c.irtra, c.intecap,
    (SELECT count(DISTINCT pe.trabajador_id) FROM personas pe
       JOIN planilla.relaciones_laborales rl ON rl.id = pe.relacion_id AND rl.empresa_id = (SELECT id FROM e)
      WHERE rl.fecha_de_inicio >= mes_declarado
        AND rl.fecha_de_inicio < (mes_declarado + interval '1 month'))::integer,
    (SELECT count(DISTINCT pe.trabajador_id) FROM personas pe
       JOIN planilla.relaciones_laborales rl ON rl.id = pe.relacion_id AND rl.empresa_id = (SELECT id FROM e)
      WHERE rl.fecha_de_fin >= mes_declarado
        AND rl.fecha_de_fin < (mes_declarado + interval '1 month'))::integer,
    (SELECT count(DISTINCT pe.trabajador_id) FROM personas pe
       JOIN planilla.trabajadores t ON t.id = pe.trabajador_id AND t.empresa_id = (SELECT id FROM e)
      WHERE coalesce(btrim(t.numero_de_afiliacion), '') = '')::integer,
    (SELECT count(*) FROM planilla.planillas p
      WHERE p.empresa_id = (SELECT id FROM e)
        AND p.mes_de_seguridad_social = mes_declarado
        AND p.estado IN ('borrador', 'calculada'))::integer
  FROM cuotas c;
$$;--> statement-breakpoint
