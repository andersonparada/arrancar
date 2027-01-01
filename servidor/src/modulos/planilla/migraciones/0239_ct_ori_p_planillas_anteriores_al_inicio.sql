-- CT-ORI-p: fijar o mover el inicio de la empresa no deja planillas aprobadas terminadas antes. Cuenta las de toda la
-- empresa, también las de grupos que quien cambia la fecha no ve: `security definer`, la empresa sale de `app.empresa_id`,
-- solo devuelve un conteo y una fecha, y sin `execute` para `public`. En una prestación anual cuenta el día del devengo.
CREATE OR REPLACE FUNCTION planilla.planillas_aprobadas_antes_de(inicio date)
RETURNS TABLE (cantidad integer, primera date)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT count(*)::integer, min(x.dia)
    FROM (
      SELECT CASE WHEN p.tipo IN ('aguinaldo', 'bono_14') THEN p.fecha_de_devengo ELSE p.hasta END AS dia
        FROM planilla.planillas p
       WHERE p.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
         AND p.estado IN ('aprobada', 'pagada')
    ) x
   WHERE x.dia < inicio;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.planillas_aprobadas_antes_de(date) FROM public;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.planillas_aprobadas_antes_de(date) TO arrancar_app;
