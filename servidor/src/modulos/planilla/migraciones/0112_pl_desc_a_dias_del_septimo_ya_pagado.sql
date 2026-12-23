-- PL-DESC-a: lo que la complementaria resta del séptimo y del asueto, y las condiciones de las fechas que otro grupo
-- de pago cubrió. En una función SQL la columna gana al parámetro del mismo nombre (planillas tiene desde y hasta):
-- por eso los parámetros van con el nombre de la función.
--
-- El séptimo es de toda la semana: se toma de cualquier grupo y período cuya semana toca el de la planilla. Cada
-- ordinaria pagó sus propios días (se suman); la línea de una complementaria es la cuenta acumulada (la mayor). Se toma
-- lo que sea más. El asueto es de una fecha y lo paga el grupo que la tiene: solo cuentan las planillas del mismo grupo
-- y período. Los permisos de ejecución no cambian.
CREATE OR REPLACE FUNCTION planilla.septimo_y_asueto_ya_pagados(planilla uuid, trabajadores uuid[], desde date, hasta date)
RETURNS TABLE (trabajador_id uuid, clave text, semana_desde date, monto numeric, cantidad numeric)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT rc.trabajador_id, c.clave_de_sistema, l.semana_desde, sum(l.monto),
         greatest(sum(l.cantidad) FILTER (WHERE p.tipo = 'ordinaria'),
                  max(l.cantidad) FILTER (WHERE p.tipo <> 'ordinaria'))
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
   GROUP BY rc.trabajador_id, c.clave_de_sistema, l.semana_desde;
$$;--> statement-breakpoint
-- La condición que regía en una fecha fuera de los tramos de la planilla: todas las de la persona (`pagada` falso) y las
-- de las fechas que una ordinaria aprobada o pagada de otra planilla cubrió (`pagada` verdadero, con la fecha ancla de su
-- grupo, que dice qué día empiezan sus semanas). Cruza grupos y
-- localidades, que la seguridad por alcance ocultaría a quien calcula.
CREATE FUNCTION planilla.condiciones_de_otras_fechas(planilla uuid, trabajadores uuid[], desde date, hasta date)
RETURNS TABLE (trabajador_id uuid, vigente_desde date, vigente_hasta date, tipo_de_pago text, unidad_del_salario text,
               pagada boolean, fecha_ancla date)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT r.trabajador_id, greatest(c.vigente_desde, r.fecha_de_inicio),
         least(coalesce(c.vigente_hasta, date '9999-12-31'), coalesce(r.fecha_de_fin, date '9999-12-31')),
         c.tipo_de_pago, c.unidad_del_salario, false, NULL::date
    FROM planilla.condiciones c
    JOIN planilla.relaciones_laborales r ON r.id = c.relacion_id
   WHERE c.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND r.trabajador_id = ANY (trabajadores)
     AND c.vigente_desde <= condiciones_de_otras_fechas.hasta
     AND (c.vigente_hasta IS NULL OR c.vigente_hasta >= condiciones_de_otras_fechas.desde)
   UNION ALL
  SELECT rc.trabajador_id, greatest(c.vigente_desde, rc.periodo_desde),
         least(coalesce(c.vigente_hasta, date '9999-12-31'), rc.periodo_hasta),
         c.tipo_de_pago, c.unidad_del_salario, true, g.fecha_ancla
    FROM planilla.recibos rc
    JOIN planilla.planillas p ON p.id = rc.planilla_id
    JOIN planilla.condiciones c ON c.relacion_id = rc.relacion_id AND c.grupo_de_pago_id = rc.grupo_de_pago_id
    JOIN planilla.grupos_de_pago g ON g.id = rc.grupo_de_pago_id
   WHERE rc.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND rc.trabajador_id = ANY (trabajadores)
     AND rc.planilla_id <> condiciones_de_otras_fechas.planilla
     AND rc.vigente
     AND p.tipo = 'ordinaria'
     AND p.estado IN ('aprobada', 'pagada')
     AND greatest(c.vigente_desde, rc.periodo_desde, condiciones_de_otras_fechas.desde)
         <= least(coalesce(c.vigente_hasta, date '9999-12-31'), rc.periodo_hasta, condiciones_de_otras_fechas.hasta);
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.condiciones_de_otras_fechas(uuid, uuid[], date, date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.condiciones_de_otras_fechas(uuid, uuid[], date, date) TO arrancar_app;
