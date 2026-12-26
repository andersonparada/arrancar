-- SABADO-2 (diseno-dia-de-la-cuadrilla.md §6.4, paso 2). En el día corto la `parte` se mide sobre las horas de ese día: para
-- lo que se trabajó de una jornada (libro de salarios y recibo) se multiplica por la proporción contra la jornada. Lo que
-- cuenta como día no cambia.
CREATE OR REPLACE FUNCTION planilla.tiempo_trabajado_del_recibo(recibo uuid)
RETURNS TABLE (contados numeric, trabajados numeric, unidades_sin_horas boolean)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  WITH pedido AS (
    SELECT c.planilla_id, c.trabajador_id, p.creado_en
      FROM planilla.recibos c
      JOIN planilla.planillas p ON p.id = c.planilla_id
     WHERE c.id = recibo AND c.empresa_id = nullif(pg_catalog.current_setting('app.empresa_id', true), '')::uuid
  ),
  suyas AS (
    SELECT n.clase, n.asistencia_del_dia_id
      FROM pedido
      JOIN planilla.novedades n ON n.planilla_id = pedido.planilla_id AND n.trabajador_id = pedido.trabajador_id
     WHERE n.estado = 'vigente' AND n.clase IN ('dias', 'unidades', 'horas_ordinarias')
  ),
  por_fecha AS (
    SELECT d.fecha, least(1, pg_catalog.sum(a.parte)) AS trabajada,
           least(1, pg_catalog.sum(a.parte * coalesce(a.parte_de_la_jornada, 1))) AS de_la_jornada,
           pg_catalog.bool_or(a.causa_del_dia_incompleto IN ('lluvia', 'empresa', 'horario_normal')) AS cortada
      FROM pedido
      JOIN planilla.asistencias_del_dia a ON a.id IN (SELECT asistencia_del_dia_id FROM suyas)
      JOIN planilla.dias_de_cuadrilla d ON d.id = a.dia_id
     WHERE a.vigente
       AND NOT EXISTS (
         SELECT 1 FROM planilla.novedades o
           JOIN planilla.planillas q ON q.id = o.planilla_id
          WHERE o.asistencia_del_dia_id = a.id AND o.estado = 'vigente'
            AND o.clase IN ('dias', 'unidades', 'horas_ordinarias') AND q.id <> pedido.planilla_id
            AND q.estado IN ('aprobada', 'pagada') AND q.creado_en < pedido.creado_en)
     GROUP BY d.fecha
  )
  SELECT coalesce(pg_catalog.sum(CASE WHEN cortada THEN 1 ELSE trabajada END), 0), coalesce(pg_catalog.sum(de_la_jornada), 0),
         EXISTS (SELECT 1 FROM suyas WHERE clase = 'unidades' AND asistencia_del_dia_id IS NULL)
    FROM por_fecha;
$$;--> statement-breakpoint

-- El recibo dice además cuántas horas tenía ese día corto.
DROP FUNCTION planilla.detalle_de_las_novedades(uuid[]);--> statement-breakpoint
CREATE FUNCTION planilla.detalle_de_las_novedades(pedidas uuid[])
RETURNS TABLE (novedad_id uuid, fecha date, clase text, labores text[], unidad text, causa text, parte numeric,
               pagada_aparte boolean, horas_del_dia_corto numeric)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT n.id, n.fecha, n.clase, coalesce(r.labores, '{}'), r.unidad, a.causa_del_dia_incompleto, a.parte,
         EXISTS (SELECT 1 FROM planilla.revisiones_del_dia v
                  WHERE v.novedad_id = n.id AND v.vigente AND v.atencion = 'pagada_aparte'),
         CASE WHEN a.parte_de_la_jornada IS NOT NULL THEN d.horas_del_dia_corto END
    FROM planilla.novedades n
    LEFT JOIN planilla.asistencias_del_dia a ON a.id = n.asistencia_del_dia_id
    LEFT JOIN planilla.dias_de_cuadrilla d ON d.id = a.dia_id
    LEFT JOIN LATERAL (
      SELECT pg_catalog.array_agg(t.descripcion ORDER BY t.orden, t.descripcion) AS labores,
             pg_catalog.max(g.unidad) AS unidad
        FROM planilla.renglones_del_dia g
        JOIN planilla.tarjetas_del_dia t ON t.id = g.tarjeta_id
       WHERE g.asistencia_id = n.asistencia_del_dia_id AND g.vigente
         AND (g.novedad_id = n.id OR g.id = n.documento_de_origen_id)
    ) r ON true
   WHERE n.empresa_id = nullif(pg_catalog.current_setting('app.empresa_id', true), '')::uuid
     AND n.id = ANY (pedidas);
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.detalle_de_las_novedades(uuid[]) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.detalle_de_las_novedades(uuid[]) TO arrancar_app;--> statement-breakpoint

-- Permisos: quien ve las cuadrillas ve sus horarios; quien las edita los fija y los anula. «La oficina» es quien los fija.
INSERT INTO core.rol_permisos (rol_id, permiso)
SELECT base.rol_id, nuevo.permiso
  FROM core.rol_permisos base
  JOIN (VALUES ('planilla.cuadrillas.ver', 'planilla.horarios-cortos.ver'),
               ('planilla.cuadrillas.editar', 'planilla.horarios-cortos.crear'),
               ('planilla.cuadrillas.editar', 'planilla.horarios-cortos.anular')
       ) AS nuevo(viejo, permiso) ON nuevo.viejo = base.permiso
ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO core.usuario_permisos (usuario_id, cuenta_id, permiso)
SELECT base.usuario_id, base.cuenta_id, nuevo.permiso
  FROM core.usuario_permisos base
  JOIN (VALUES ('planilla.cuadrillas.ver', 'planilla.horarios-cortos.ver'),
               ('planilla.cuadrillas.editar', 'planilla.horarios-cortos.crear'),
               ('planilla.cuadrillas.editar', 'planilla.horarios-cortos.anular')
       ) AS nuevo(viejo, permiso) ON nuevo.viejo = base.permiso
ON CONFLICT DO NOTHING;--> statement-breakpoint

INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES ('planilla.horarios-cortos', 'Con qué horario se trabajaba cada día sustenta lo pagado, mientras exista la empresa'),
       ('planilla.configuracion', 'Cada cambio de las reglas con que se calcula y se paga la planilla sustenta lo pagado, mientras exista la empresa (Código de Trabajo, arts. 61 y 102)')
ON CONFLICT DO NOTHING;
