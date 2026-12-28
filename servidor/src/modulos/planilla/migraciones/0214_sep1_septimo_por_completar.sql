-- SEP-1: corrige a quién admite la complementaria por una falta sin justificar anulada o justificada después (0213). Ya
-- no se excluye a quien tiene alguna línea de séptimo de la semana (la ordinaria pudo pagar solo la parte del destajo),
-- sino a quien ya tiene una complementaria del período calculada después del arreglo; y cuentan todas las semanas que
-- toca la falta según su cantidad. El rango por cantidad es holgado a propósito (descansos y asuetos no la gastan): el
-- motor calcula lo que corresponde y resta lo pagado. `security definer`: la empresa sale de `app.empresa_id`; sin
-- `execute` para `public`.
CREATE OR REPLACE FUNCTION planilla.con_septimo_por_completar(grupo uuid, desde date, hasta date, planilla uuid)
RETURNS SETOF uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT n.trabajador_id
    FROM planilla.novedades n
    JOIN planilla.planillas p ON p.empresa_id = n.empresa_id AND p.grupo_de_pago_id = grupo AND p.tipo = 'ordinaria'
     AND p.estado IN ('aprobada', 'pagada') AND p.desde = con_septimo_por_completar.desde
     AND p.hasta = con_septimo_por_completar.hasta AND p.calculada_en < n.creado_en
    JOIN planilla.relaciones_laborales r ON r.trabajador_id = n.trabajador_id
    JOIN planilla.condiciones c ON c.relacion_id = r.id AND c.grupo_de_pago_id = grupo AND c.tipo_de_pago <> 'sueldo'
     AND c.vigente_desde <= p.hasta AND (c.vigente_hasta IS NULL OR c.vigente_hasta >= p.desde)
   WHERE n.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND n.motivo_de_ausencia = 'vacaciones' AND n.estado = 'vigente' AND n.pago_de_vacaciones = 'ya_pagado'
     AND n.fecha <= p.hasta AND n.fecha + (n.cantidad::integer - 1) >= p.desde - 6
     AND NOT EXISTS (SELECT 1 FROM planilla.planillas q
                      WHERE q.empresa_id = n.empresa_id AND q.grupo_de_pago_id = grupo AND q.tipo = 'complementaria'
                        AND q.id <> con_septimo_por_completar.planilla AND q.estado IN ('aprobada', 'pagada')
                        AND q.desde = p.desde AND q.hasta = p.hasta AND q.calculada_en > n.creado_en)
   UNION
  SELECT n.trabajador_id
    FROM planilla.novedades n
   CROSS JOIN LATERAL (
         SELECT n.fecha + CASE WHEN n.cantidad > 1 THEN ceil(n.cantidad)::integer * 2 ELSE 0 END AS hasta) AS falta
    JOIN planilla.planillas p ON p.empresa_id = n.empresa_id AND p.grupo_de_pago_id = grupo AND p.tipo = 'ordinaria'
     AND p.estado IN ('aprobada', 'pagada') AND p.desde = con_septimo_por_completar.desde
     AND p.hasta = con_septimo_por_completar.hasta AND n.creado_en < p.calculada_en
    JOIN planilla.grupos_de_pago g ON g.id = p.grupo_de_pago_id
    JOIN planilla.relaciones_laborales r ON r.trabajador_id = n.trabajador_id
    JOIN planilla.condiciones c ON c.relacion_id = r.id AND c.grupo_de_pago_id = grupo AND c.tipo_de_pago <> 'sueldo'
     AND c.vigente_desde <= p.hasta AND (c.vigente_hasta IS NULL OR c.vigente_hasta >= p.desde)
   CROSS JOIN LATERAL (
         SELECT CASE WHEN n.estado = 'anulada' THEN n.actualizado_en ELSE (
                  SELECT max(j.creado_en) FROM planilla.novedades j
                   WHERE j.empresa_id = n.empresa_id AND j.trabajador_id = n.trabajador_id AND j.estado = 'vigente'
                     AND j.clase = 'ausencia' AND j.motivo_de_ausencia <> 'injustificada' AND j.fecha <= falta.hasta
                     AND j.fecha + CASE WHEN j.cantidad > 1 THEN ceil(j.cantidad)::integer * 2 ELSE 0 END >= n.fecha
                ) END AS en) AS arreglo
   WHERE n.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND n.motivo_de_ausencia = 'injustificada'
     AND n.fecha - ((n.fecha - g.fecha_ancla) % 7 + 7) % 7 + 6 <= p.hasta
     AND falta.hasta - ((falta.hasta - g.fecha_ancla) % 7 + 7) % 7 + 6 >= p.desde
     AND arreglo.en > p.calculada_en
     AND NOT EXISTS (SELECT 1 FROM planilla.planillas q
                      WHERE q.empresa_id = n.empresa_id AND q.grupo_de_pago_id = grupo AND q.tipo = 'complementaria'
                        AND q.id <> con_septimo_por_completar.planilla AND q.estado IN ('aprobada', 'pagada')
                        AND q.desde = p.desde AND q.hasta = p.hasta AND q.calculada_en > arreglo.en);
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.con_septimo_por_completar(uuid, date, date, uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.con_septimo_por_completar(uuid, date, date, uuid) TO arrancar_app;
