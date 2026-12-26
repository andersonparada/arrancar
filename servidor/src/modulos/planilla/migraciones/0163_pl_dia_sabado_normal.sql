ALTER TABLE "planilla"."asistencias_del_dia" DROP CONSTRAINT "asistencias_del_dia_causa_valida";--> statement-breakpoint
ALTER TABLE "planilla"."asistencias_del_dia" ADD CONSTRAINT "asistencias_del_dia_causa_valida" CHECK (("planilla"."asistencias_del_dia"."situacion" = 'presente' and "planilla"."asistencias_del_dia"."parte" < 1) = ("planilla"."asistencias_del_dia"."causa_del_dia_incompleto" is not null) and ("planilla"."asistencias_del_dia"."causa_del_dia_incompleto" is null or "planilla"."asistencias_del_dia"."causa_del_dia_incompleto" in ('acordado', 'lluvia', 'empresa', 'horario_normal')));--> statement-breakpoint
-- El sábado de jornada normal (dictamen del abogado laboral, diseno-dia-de-la-cuadrilla.md §6.4) cuenta un día entero en
-- el recibo, como el que cortan la lluvia o la finca; las horas trabajadas siguen siendo las de verdad.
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
  SELECT coalesce(pg_catalog.sum(CASE WHEN cortada THEN 1 ELSE trabajada END), 0), coalesce(pg_catalog.sum(trabajada), 0),
         EXISTS (SELECT 1 FROM suyas WHERE clase = 'unidades' AND asistencia_del_dia_id IS NULL)
    FROM por_fecha;
$$;--> statement-breakpoint
-- Y en el costo, todo a las labores: la parte de cada una se lleva al día entero (nada es «tiempo que cortó la empresa»).
CREATE OR REPLACE FUNCTION planilla.trabajo_para_repartir(trabajadores uuid[], desde date, hasta date, pedidas uuid[])
RETURNS TABLE (trabajador_id uuid, asistencia_id uuid, renglon_id uuid, novedad_id uuid, forma text, parte numeric,
               cuenta numeric, con_sueldo boolean, tarjeta_id uuid, orden smallint, fecha date, localidad_id uuid,
               destino_de_la_labor text, en_siembra boolean)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT g.trabajador_id, g.asistencia_id, g.id, g.novedad_id, g.forma,
         CASE WHEN a.causa_del_dia_incompleto = 'horario_normal' AND a.parte > 0 THEN g.parte / a.parte ELSE g.parte END,
         CASE WHEN a.causa_del_dia_incompleto IN ('lluvia', 'empresa', 'horario_normal') THEN 1 ELSE a.parte END,
         a.con_sueldo, t.id, t.orden, d.fecha, d.localidad_id, l.destino_del_costo, t.modulo_de_rubro IS NOT NULL
    FROM planilla.renglones_del_dia g
    JOIN planilla.asistencias_del_dia a ON a.id = g.asistencia_id
    JOIN planilla.tarjetas_del_dia t ON t.id = g.tarjeta_id
    JOIN planilla.dias_de_cuadrilla d ON d.id = g.dia_id
    JOIN planilla.formas_de_labor f ON f.id = t.forma_de_labor_id
    JOIN planilla.labores l ON l.id = f.labor_id
   WHERE g.empresa_id = nullif(pg_catalog.current_setting('app.empresa_id', true), '')::uuid
     AND g.vigente AND g.trabajador_id = ANY (trabajadores)
     AND (d.fecha BETWEEN desde AND hasta
          OR g.asistencia_id IN (SELECT n.asistencia_del_dia_id FROM planilla.novedades n WHERE n.id = ANY (pedidas)));
$$;
