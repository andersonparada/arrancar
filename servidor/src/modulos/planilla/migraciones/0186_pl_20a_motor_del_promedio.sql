-- Custom SQL migration file, put your code below! ---- PL-20a-2 (docs/modulos/diseno-planilla.md, PL-20): el motor del promedio del finiquito.
-- 1. Lo pagado sale con su relación, para restar solo lo de la cadena de antigüedad que se liquida.
DROP FUNCTION planilla.prestaciones_para_finiquito(uuid, uuid[]);--> statement-breakpoint
CREATE FUNCTION planilla.prestaciones_para_finiquito(planilla uuid, trabajadores uuid[])
RETURNS TABLE (trabajador_id uuid, naturaleza text, periodo_de_prestacion date, periodo_hasta date, monto numeric, cantidad numeric, origen text, relacion_id uuid)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT rc.trabajador_id, l.naturaleza, l.periodo_de_prestacion, rc.periodo_hasta, l.monto,
         CASE WHEN l.naturaleza = 'vacaciones_compensadas'
              THEN coalesce((SELECT (c.parametros->>'diasPagados')::numeric FROM planilla.computos_de_finiquito c
                              WHERE c.recibo_id = rc.id AND c.prestacion = 'vacaciones'), 0)
              ELSE l.cantidad END,
         l.origen, rc.relacion_id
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
GRANT EXECUTE ON FUNCTION planilla.prestaciones_para_finiquito(uuid, uuid[]) TO arrancar_app;--> statement-breakpoint
-- 2. Las suspensiones y los días pagados anotados, sin limitar por alcance, con el ancla de la semana de su grupo.
CREATE FUNCTION planilla.ausencias_para_finiquito(trabajadores uuid[])
RETURNS TABLE (trabajador_id uuid, fecha date, cantidad numeric, suspension boolean, fecha_ancla date)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT n.trabajador_id, n.fecha, n.cantidad,
         coalesce(n.motivo_de_ausencia IN ('suspension_igss', 'suspension_sin_cobertura_igss'), false),
         g.fecha_ancla
    FROM planilla.novedades n
    JOIN planilla.grupos_de_pago g ON g.id = n.grupo_de_pago_id
   WHERE n.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND n.trabajador_id = ANY (trabajadores)
     AND n.estado = 'vigente'
     AND (n.clase IN ('dias', 'horas_ordinarias', 'unidades')
          OR (n.clase = 'ausencia'
              AND n.motivo_de_ausencia IN ('suspension_igss', 'suspension_sin_cobertura_igss', 'permiso_con_goce')))
   ORDER BY n.fecha, n.id;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.ausencias_para_finiquito(uuid[]) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.ausencias_para_finiquito(uuid[]) TO arrancar_app;--> statement-breakpoint
-- 3. La cita de la cifra del Bono 14: el mes completo lo fija el art. 2.
UPDATE planilla.parametros_legales
   SET fuente = 'Decreto 42-92 del Congreso, art. 2: un salario ordinario mensual por año, o su parte proporcional'
 WHERE clave = 'bono_14_pct' AND fuente = 'Decreto 42-92 del Congreso, art. 1: un mes de salario';
