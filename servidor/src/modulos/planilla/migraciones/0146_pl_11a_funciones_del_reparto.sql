-- PL-11a (diseno-dia-de-la-cuadrilla.md §13): lo que Drizzle no expresa del reparto de cada línea. Corre como el dueño.

-- Los recibos que ya existen: cada línea entera a su destino, que era el único de su recibo. Va antes del disparador,
-- que no deja escribir los de una planilla cerrada.
INSERT INTO "planilla"."repartos_de_linea" ("empresa_id", "linea_id", "recibo_id", "localidad_id", "grupo_de_pago_id",
  "destino", "localidad_de_destino_id", "departamento_id", "modulo_de_rubro", "monto")
SELECT l.empresa_id, l.id, l.recibo_id, l.localidad_id, l.grupo_de_pago_id, c.destino, c.localidad_de_destino_id,
       c.departamento_id, c.modulo_de_rubro, l.monto
  FROM "planilla"."lineas_de_recibo" l
  JOIN LATERAL (SELECT * FROM "planilla"."costos_de_recibo" x WHERE x.recibo_id = l.recibo_id LIMIT 1) c ON true;--> statement-breakpoint

CREATE TRIGGER proteger_planilla_cerrada BEFORE INSERT OR UPDATE OR DELETE ON "planilla"."repartos_de_linea"
  FOR EACH ROW EXECUTE FUNCTION planilla.proteger_planilla_cerrada();--> statement-breakpoint

-- En qué tarjetas trabajó cada persona, para repartir su recibo: las de esas fechas y las de las novedades que paga, aunque
-- quien calcula no vea la finca donde se trabajó. No devuelve precios ni importes.
CREATE FUNCTION planilla.trabajo_para_repartir(trabajadores uuid[], desde date, hasta date, pedidas uuid[])
RETURNS TABLE (trabajador_id uuid, asistencia_id uuid, novedad_id uuid, forma text, parte numeric, cuenta numeric,
               tarjeta_id uuid, orden smallint, fecha date, localidad_id uuid, destino_de_la_labor text,
               en_siembra boolean)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT g.trabajador_id, g.asistencia_id, g.novedad_id, g.forma, g.parte,
         CASE WHEN a.causa_del_dia_incompleto IN ('lluvia', 'empresa') THEN 1 ELSE a.parte END,
         t.id, t.orden, d.fecha, d.localidad_id, l.destino_del_costo, t.modulo_de_rubro IS NOT NULL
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
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.trabajo_para_repartir(uuid[], date, date, uuid[]) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.trabajo_para_repartir(uuid[], date, date, uuid[]) TO arrancar_app;
