-- QA-R2 (`docs/modulos/bancos.md`): Bancos no ofrece lo que se rechazaría de un movimiento con costos asignados, tampoco
-- con todos ya anulados (la llave de la asignación impide borrarlo). Una sola consulta para toda la lista. Corre como el
-- dueño (quien mira Bancos puede no ver la localidad del ciclo) y solo dice de qué movimientos de la empresa de la
-- transacción hay asignaciones y si queda alguna vigente.
CREATE FUNCTION cultivos.asignaciones_de_movimientos(movimientos uuid[])
RETURNS TABLE (movimiento_id uuid, vigentes boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT a.movimiento_bancario_id, pg_catalog.bool_or(a.estado = 'vigente')
    FROM cultivos.asignaciones a
   WHERE a.movimiento_bancario_id = ANY (movimientos)
     AND a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
   GROUP BY a.movimiento_bancario_id
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.asignaciones_de_movimientos(uuid[]) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cultivos.asignaciones_de_movimientos(uuid[]) TO arrancar_app;
