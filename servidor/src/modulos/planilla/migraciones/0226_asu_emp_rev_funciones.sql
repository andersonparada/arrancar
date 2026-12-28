-- ASU-EMP, revisión: el sueldo semanal entra en los controles del asueto; mover o quitar uno obliga a calcular de nuevo
-- lo que alcanzaba; solo está usado el que alguna planilla aprobada calculó; y lo ya pagado se sabe por día.

CREATE OR REPLACE FUNCTION planilla.con_el_asueto(a planilla.asuetos_de_empresa, grupo uuid, cuando date)
RETURNS SETOF uuid
LANGUAGE sql
STABLE
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT r.trabajador_id
    FROM planilla.condiciones c
    JOIN planilla.relaciones_laborales r ON r.id = c.relacion_id
   WHERE c.empresa_id = a.empresa_id AND c.grupo_de_pago_id = grupo
     AND (c.tipo_de_pago <> 'sueldo' OR c.unidad_del_salario = 'semana')
     AND (a.localidad_id IS NULL OR c.localidad_id = a.localidad_id)
     AND c.vigente_desde <= cuando AND (c.vigente_hasta IS NULL OR c.vigente_hasta >= cuando)
     AND r.fecha_de_inicio <= cuando AND (r.fecha_de_fin IS NULL OR r.fecha_de_fin >= cuando);
$$;--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.asueto_de_empresa_usado(asueto uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
      FROM planilla.asuetos_de_empresa a
      JOIN planilla.planillas p ON p.empresa_id = a.empresa_id AND p.estado IN ('aprobada', 'pagada')
       AND p.tipo IN ('ordinaria', 'complementaria')
     CROSS JOIN LATERAL planilla.dias_del_asueto(a, p.desde, p.hasta) AS cuando
     WHERE a.id = asueto AND a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       AND (a.activo OR a.inactivo_desde IS NOT NULL)
       AND (a.inactivo_desde IS NULL OR cuando < a.inactivo_desde)
       -- Solo cuenta lo calculado cuando ya concedía lo que hoy dice: lo calculado antes no lo pagó.
       AND p.calculada_en >= coalesce(a.concedido_en, a.creado_en)
       AND p.calculada_en >= p.asuetos_de_empresa_desde
       AND EXISTS (SELECT 1 FROM planilla.con_el_asueto(a, p.grupo_de_pago_id, cuando)));
$$;--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.asuetos_despues_del_calculo(planilla uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
      FROM planilla.planillas p
     WHERE p.id = planilla AND p.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       AND p.tipo IN ('ordinaria', 'complementaria')
       AND (p.asuetos_de_empresa_movidos_en > p.calculada_en
            OR EXISTS (
              SELECT 1
                FROM planilla.asuetos_de_empresa a
               CROSS JOIN LATERAL planilla.dias_del_asueto(a, p.desde - 6, p.hasta) AS cuando
               WHERE a.empresa_id = p.empresa_id
                 AND (a.actualizado_en > p.calculada_en
                      OR (p.calculada_en < p.asuetos_de_empresa_desde AND (a.activo OR a.inactivo_desde IS NOT NULL)))
                 AND EXISTS (SELECT 1 FROM planilla.con_el_asueto(a, p.grupo_de_pago_id, cuando)))));
$$;--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.septimo_y_asueto_ya_pagados(planilla uuid, trabajadores uuid[], desde date, hasta date)
RETURNS TABLE (trabajador_id uuid, clave text, semana_desde date, monto numeric, cantidad numeric)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  -- El asueto que dice qué día paga va por esa fecha, con clave propia; lo demás, por semana.
  SELECT rc.trabajador_id,
         CASE WHEN l.fecha_del_asueto IS NULL THEN c.clave_de_sistema ELSE 'asueto_de_fecha' END,
         coalesce(l.fecha_del_asueto, l.semana_desde), sum(l.monto),
         greatest(sum(l.cantidad) FILTER (WHERE p.tipo IN ('ordinaria', 'vacaciones')),
                  max(l.cantidad) FILTER (WHERE p.tipo NOT IN ('ordinaria', 'vacaciones')))
    FROM planilla.lineas_de_recibo l
    JOIN planilla.recibos rc ON rc.id = l.recibo_id
    JOIN planilla.planillas p ON p.id = rc.planilla_id
    JOIN planilla.conceptos c ON c.id = l.concepto_id
   WHERE rc.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND rc.trabajador_id = ANY (trabajadores)
     AND rc.planilla_id <> septimo_y_asueto_ya_pagados.planilla
     AND rc.vigente
     AND p.estado IN ('aprobada', 'pagada')
     AND l.semana_desde BETWEEN septimo_y_asueto_ya_pagados.desde - 6 AND septimo_y_asueto_ya_pagados.hasta
     AND (c.clave_de_sistema = 'septimo_dia'
          OR (c.clave_de_sistema = 'asueto_pagado'
              AND rc.periodo_hasta BETWEEN septimo_y_asueto_ya_pagados.desde AND septimo_y_asueto_ya_pagados.hasta
              AND rc.grupo_de_pago_id = (SELECT propia.grupo_de_pago_id FROM planilla.planillas propia
                                          WHERE propia.id = septimo_y_asueto_ya_pagados.planilla)))
   GROUP BY rc.trabajador_id, c.clave_de_sistema, l.fecha_del_asueto, l.semana_desde
   UNION ALL
  -- El primer día de incapacidad es de una fecha y de la persona, lo pagara el grupo que fuera: la tercera columna trae
  -- la fecha. El asueto con fecha (solo se guarda dentro de una suspensión) pudo ser ese primer día: va con clave propia,
  -- aparte de su suma por semana.
  SELECT rc.trabajador_id,
         CASE c.clave_de_sistema WHEN 'asueto_pagado' THEN 'asueto_en_suspension' ELSE c.clave_de_sistema END,
         l.fecha, sum(l.monto), sum(l.cantidad)
    FROM planilla.lineas_de_recibo l
    JOIN planilla.recibos rc ON rc.id = l.recibo_id
    JOIN planilla.planillas p ON p.id = rc.planilla_id
    JOIN planilla.conceptos c ON c.id = l.concepto_id
   WHERE rc.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND rc.trabajador_id = ANY (trabajadores)
     AND rc.planilla_id <> septimo_y_asueto_ya_pagados.planilla
     AND rc.vigente
     AND p.estado IN ('aprobada', 'pagada')
     AND (c.clave_de_sistema = 'primer_dia_de_incapacidad' OR (c.clave_de_sistema = 'asueto_pagado' AND l.monto > 0))
     AND l.fecha BETWEEN septimo_y_asueto_ya_pagados.desde - 6 AND septimo_y_asueto_ya_pagados.hasta
   GROUP BY rc.trabajador_id, c.clave_de_sistema, l.fecha
   UNION ALL
  -- VAC-2a: aparte, lo del séptimo que pagó una planilla de vacaciones: la ordinaria rehecha también lo resta.
  SELECT rc.trabajador_id, 'septimo_en_vacaciones', l.semana_desde, sum(l.monto), sum(l.cantidad)
    FROM planilla.lineas_de_recibo l
    JOIN planilla.recibos rc ON rc.id = l.recibo_id
    JOIN planilla.planillas p ON p.id = rc.planilla_id
    JOIN planilla.conceptos c ON c.id = l.concepto_id
   WHERE rc.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND rc.trabajador_id = ANY (trabajadores)
     AND rc.planilla_id <> septimo_y_asueto_ya_pagados.planilla
     AND rc.vigente
     AND p.estado IN ('aprobada', 'pagada')
     AND p.tipo = 'vacaciones'
     AND c.clave_de_sistema = 'septimo_dia'
     AND l.semana_desde BETWEEN septimo_y_asueto_ya_pagados.desde - 6 AND septimo_y_asueto_ya_pagados.hasta
   GROUP BY rc.trabajador_id, l.semana_desde;
$$;--> statement-breakpoint
-- Desde cuándo concede lo que hoy dice: cambia al moverlo o al reactivar uno que nunca se usó.
CREATE OR REPLACE FUNCTION planilla.anotar_concesion_del_asueto()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, planilla, pg_temp
AS $$
BEGIN
  IF (NEW.localidad_id, NEW.repeticion, NEW.mes, NEW.dia, NEW.fecha, NEW.medio_dia)
       IS DISTINCT FROM (OLD.localidad_id, OLD.repeticion, OLD.mes, OLD.dia, OLD.fecha, OLD.medio_dia)
     OR (NEW.activo AND NOT OLD.activo AND OLD.inactivo_desde IS NULL) THEN
    NEW.concedido_en := now();
  END IF;
  RETURN NEW;
END $$;--> statement-breakpoint
CREATE TRIGGER anotar_concesion BEFORE UPDATE ON planilla.asuetos_de_empresa
FOR EACH ROW EXECUTE FUNCTION planilla.anotar_concesion_del_asueto();--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.anotar_concesion_del_asueto() FROM PUBLIC;--> statement-breakpoint
-- Al moverlo o quitarlo, las planillas calculadas que alcanzaba con su fecha y localidad de antes ya no la traen: se
-- marcan para calcular de nuevo. `security definer`: también las que quien cambia el asueto no ve.
CREATE OR REPLACE FUNCTION planilla.marcar_planillas_del_asueto()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
BEGIN
  IF NOT (OLD.activo OR OLD.inactivo_desde IS NOT NULL) THEN
    RETURN NULL;
  END IF;
  IF TG_OP = 'UPDATE' THEN
    IF (NEW.localidad_id, NEW.repeticion, NEW.mes, NEW.dia, NEW.fecha)
         IS NOT DISTINCT FROM (OLD.localidad_id, OLD.repeticion, OLD.mes, OLD.dia, OLD.fecha) THEN
      RETURN NULL;
    END IF;
  END IF;
  UPDATE planilla.planillas p
     SET asuetos_de_empresa_movidos_en = now()
   WHERE p.empresa_id = OLD.empresa_id AND p.estado IN ('borrador', 'calculada') AND p.calculada_en IS NOT NULL
     AND p.tipo IN ('ordinaria', 'complementaria')
     AND EXISTS (SELECT 1 FROM planilla.dias_del_asueto(OLD, p.desde - 6, p.hasta) AS cuando
                  WHERE EXISTS (SELECT 1 FROM planilla.con_el_asueto(OLD, p.grupo_de_pago_id, cuando)));
  RETURN NULL;
END $$;--> statement-breakpoint
CREATE TRIGGER marcar_planillas AFTER UPDATE OR DELETE ON planilla.asuetos_de_empresa
FOR EACH ROW EXECUTE FUNCTION planilla.marcar_planillas_del_asueto();--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.marcar_planillas_del_asueto() FROM PUBLIC;
