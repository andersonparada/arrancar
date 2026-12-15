-- PL-13, PARA REVISION DE SEGURIDAD: cuando Empresas cambia la fecha de inicio con la carga abierta, o la revisa para
-- cerrarla, Planilla necesita ver los saldos iniciales de TODA la empresa, pero quien lo hace puede no ver todas las
-- localidades ni grupos de pago (RLS por alcance). Estas funciones corren con los permisos del dueño de las tablas, solo
-- sobre la empresa de la transaccion (app.empresa_id, nunca un parametro) y NO devuelven montos ni nombres: dos cuentan
-- y una vuelve a fechar el corte.

-- Cuantos saldos son de una relacion iniciada desde la fecha dada.
CREATE FUNCTION planilla.contar_saldos_iniciales_desde(desde date)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT count(*)::integer
    FROM planilla.saldos_iniciales s
    JOIN planilla.relaciones_laborales r ON r.id = s.relacion_id AND r.empresa_id = s.empresa_id
   WHERE s.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND r.fecha_de_inicio >= desde;
$$;
--> statement-breakpoint
-- Cuantos saldos hay y cuantas relaciones vigentes al corte no tienen saldo (solo conteos).
CREATE FUNCTION planilla.contar_saldos_y_faltantes(corte date)
RETURNS TABLE (saldos integer, sin_saldo integer)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT (SELECT count(*)::integer FROM planilla.saldos_iniciales s
           WHERE s.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid),
         (SELECT count(*)::integer FROM planilla.relaciones_laborales r
           WHERE r.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
             AND r.fecha_de_inicio <= corte
             AND (r.fecha_de_fin IS NULL OR r.fecha_de_fin >= corte)
             AND NOT EXISTS (SELECT 1 FROM planilla.saldos_iniciales s
                              WHERE s.relacion_id = r.id AND s.empresa_id = r.empresa_id));
$$;
--> statement-breakpoint
-- Vuelve a fechar el corte de todos los saldos de la empresa.
CREATE FUNCTION planilla.reubicar_saldos_iniciales(nuevo_corte date)
RETURNS void
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  UPDATE planilla.saldos_iniciales
     SET fecha_de_corte = nuevo_corte
   WHERE empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION planilla.contar_saldos_iniciales_desde(date) FROM PUBLIC;
--> statement-breakpoint
REVOKE ALL ON FUNCTION planilla.contar_saldos_y_faltantes(date) FROM PUBLIC;
--> statement-breakpoint
REVOKE ALL ON FUNCTION planilla.reubicar_saldos_iniciales(date) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.contar_saldos_iniciales_desde(date) TO arrancar_app;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.contar_saldos_y_faltantes(date) TO arrancar_app;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.reubicar_saldos_iniciales(date) TO arrancar_app;
