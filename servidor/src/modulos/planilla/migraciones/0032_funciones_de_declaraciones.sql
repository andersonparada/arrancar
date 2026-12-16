-- PL-10 (docs/modulos/diseno-planilla.md §3.13): lo que la declaración del IGSS y el pago del ISR retenido leen de las
-- planillas de TODA la empresa. La declaración es de la empresa entera: quien la prepara puede ver solo una localidad o un
-- grupo, y con la seguridad por alcance sumaría una parte. Estas funciones suman sin limitar por alcance y devuelven solo
-- totales y conteos (ni recibo, ni persona, ni localidad). Reglas de toda función `security definer` de Planilla: la
-- empresa sale de `app.empresa_id`, nunca de un parámetro; `search_path` fijo; sin `execute` para `public`.

CREATE FUNCTION planilla.resumen_para_declarar(mes_declarado date)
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
    SELECT coalesce(sum(l.monto) FILTER (WHERE l.naturaleza = 'igss_laboral'), 0) AS laboral,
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
REVOKE EXECUTE ON FUNCTION planilla.resumen_para_declarar(date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.resumen_para_declarar(date) TO arrancar_app;--> statement-breakpoint

-- El ISR retenido de un mes: las líneas `isr` de los recibos vigentes de las planillas aprobadas o pagadas cuya fecha de
-- devengo cae en ese mes (la retención se hace al devengar el sueldo).
CREATE FUNCTION planilla.isr_retenido_del_mes(mes_retenido date)
RETURNS numeric
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT coalesce(sum(l.monto), 0)
    FROM planilla.lineas_de_recibo l
    JOIN planilla.recibos r ON r.id = l.recibo_id AND r.empresa_id = l.empresa_id
    JOIN planilla.planillas p ON p.id = r.planilla_id AND p.empresa_id = r.empresa_id
   WHERE l.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND l.naturaleza = 'isr'
     AND r.vigente
     AND p.estado IN ('aprobada', 'pagada')
     AND p.fecha_de_devengo >= mes_retenido
     AND p.fecha_de_devengo < (mes_retenido + interval '1 month');
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.isr_retenido_del_mes(date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.isr_retenido_del_mes(date) TO arrancar_app;--> statement-breakpoint

-- La auditoría de las declaraciones del IGSS y del pago del ISR retenido no se depura mientras exista la empresa: son la
-- prueba de que se declararon y pagaron las cuotas y lo retenido (Ley del IGSS; Ley de Actualización Tributaria). Corre
-- como dueño, así que puede escribir en el catálogo del core.
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES
  ('planilla.declaraciones', 'Cuándo se declararon y pagaron las cuotas del IGSS, IRTRA e INTECAP, y su anulación, deben poder demostrarse mientras exista la empresa (Ley Orgánica del IGSS)'),
  ('planilla.isr-retenido', 'Cuándo se pagó a la SAT el ISR retenido a los trabajadores, y su anulación, deben poder demostrarse mientras exista la empresa (Ley de Actualización Tributaria)')
ON CONFLICT DO NOTHING;
