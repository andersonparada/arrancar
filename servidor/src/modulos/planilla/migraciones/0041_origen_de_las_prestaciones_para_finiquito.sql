-- PL-FT (docs/modulos/diseno-planilla.md §26.6): el finiquito distingue lo que se pagó por un concepto fijo de la condición
-- (origen `condicion`) de lo que se pagó con una novedad de monto, para mostrarlo como «pagado por condición» y avisar.
-- Cambia lo que devuelve la función, así que se reemplaza entera; sigue siendo `security definer` y sin `execute` para `public`.
DROP FUNCTION planilla.prestaciones_para_finiquito(uuid, uuid[]);--> statement-breakpoint
CREATE FUNCTION planilla.prestaciones_para_finiquito(planilla uuid, trabajadores uuid[])
RETURNS TABLE (trabajador_id uuid, naturaleza text, periodo_de_prestacion date, periodo_hasta date, monto numeric, cantidad numeric, origen text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT rc.trabajador_id, l.naturaleza, l.periodo_de_prestacion, rc.periodo_hasta, l.monto,
         CASE WHEN l.naturaleza = 'vacaciones_compensadas'
              THEN coalesce((SELECT (c.parametros->>'diasPagados')::numeric FROM planilla.computos_de_finiquito c
                              WHERE c.recibo_id = rc.id AND c.prestacion = 'vacaciones'), 0)
              ELSE l.cantidad END,
         l.origen
    FROM planilla.lineas_de_recibo l
    JOIN planilla.recibos rc ON rc.id = l.recibo_id
    JOIN planilla.planillas p ON p.id = rc.planilla_id
   WHERE rc.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND rc.trabajador_id = ANY (trabajadores)
     AND rc.planilla_id <> planilla
     AND rc.vigente
     AND p.estado IN ('aprobada', 'pagada')
     AND l.naturaleza IN ('aguinaldo', 'bono_14', 'vacaciones_gozadas', 'vacaciones_compensadas', 'provision_aguinaldo', 'provision_bono_14', 'provision_vacaciones');
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.prestaciones_para_finiquito(uuid, uuid[]) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.prestaciones_para_finiquito(uuid, uuid[]) TO arrancar_app;
