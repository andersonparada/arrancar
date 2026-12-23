-- PL-DESC-a: los días del séptimo ya pagado, cuando la persona cambió de grupo a media semana. Cada ordinaria pagó sus
-- propios días (se suman); la línea de una complementaria es la cuenta acumulada de la semana (la mayor). Se toma lo que
-- sea más. El monto se sigue sumando. Los permisos de ejecución de la función no cambian.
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
     AND rc.planilla_id <> planilla
     AND rc.vigente
     AND p.estado IN ('aprobada', 'pagada')
     AND rc.periodo_hasta BETWEEN desde AND hasta
     AND c.clave_de_sistema IN ('septimo_dia', 'asueto_pagado')
     AND l.semana_desde IS NOT NULL
   GROUP BY rc.trabajador_id, c.clave_de_sistema, l.semana_desde;
$$;
