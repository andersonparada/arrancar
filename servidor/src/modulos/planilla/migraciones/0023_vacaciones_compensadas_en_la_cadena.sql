-- Las vacaciones que un finiquito anterior de la cadena ya compensó abonan al siguiente (§23.7.3 fila 8): la línea
-- `vacaciones_compensadas` trae en `cantidad` los días pagados que guardó su cómputo (`parametros.diasPagados`).
CREATE OR REPLACE FUNCTION planilla.prestaciones_para_finiquito(planilla uuid, trabajadores uuid[])
RETURNS TABLE (trabajador_id uuid, naturaleza text, periodo_de_prestacion date, periodo_hasta date, monto numeric, cantidad numeric)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT rc.trabajador_id, l.naturaleza, l.periodo_de_prestacion, rc.periodo_hasta, l.monto,
         CASE WHEN l.naturaleza = 'vacaciones_compensadas'
              THEN coalesce((SELECT (c.parametros->>'diasPagados')::numeric FROM planilla.computos_de_finiquito c
                              WHERE c.recibo_id = rc.id AND c.prestacion = 'vacaciones'), 0)
              ELSE l.cantidad END
    FROM planilla.lineas_de_recibo l
    JOIN planilla.recibos rc ON rc.id = l.recibo_id
    JOIN planilla.planillas p ON p.id = rc.planilla_id
   WHERE rc.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND rc.trabajador_id = ANY (trabajadores)
     AND rc.planilla_id <> planilla
     AND rc.vigente
     AND p.estado IN ('aprobada', 'pagada')
     AND l.naturaleza IN ('aguinaldo', 'bono_14', 'vacaciones_gozadas', 'vacaciones_compensadas', 'provision_aguinaldo', 'provision_bono_14', 'provision_vacaciones');
$$;
