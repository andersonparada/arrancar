-- CXC-5: al rechazar un cheque de la caja se pregunta si ya salió, siempre que el turno del recibo siga abierto y sin
-- comparar montos: depositar o devolver desde él cheques de un turno anterior no dice si este sigue en la gaveta.
--
-- Quien rechaza puede no tener asignada esa caja y `turnos` solo se ve en las cajas asignadas, así que la consulta corre
-- como el dueño (`security definer`, sin RLS), con `search_path` fijo y `pg_temp` al final para que un tipo temporal no
-- suplante a uno del sistema. La empresa sale de `app.empresa_id`, nunca de un parámetro, y se exige en cada unión. Solo
-- devuelve el nombre de quien responde por el turno: ningún monto ni cuál es la caja.
CREATE FUNCTION cuentas_por_cobrar.turno_con_el_cheque(p_cobros uuid[])
RETURNS TABLE (responsable text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
SET row_security = off
AS $$
  SELECT DISTINCT coalesce(nullif(trim(u.nombres || ' ' || u.apellidos), ''), 'otra persona')
    FROM cuentas_por_cobrar.cobros c
    LEFT JOIN cuentas_por_cobrar.movimientos_de_caja m
      ON m.id = c.movimiento_de_caja_id AND m.empresa_id = c.empresa_id
    LEFT JOIN cuentas_por_cobrar.pagos_de_venta p ON p.id = c.pago_de_venta_id AND p.empresa_id = c.empresa_id
    JOIN cuentas_por_cobrar.turnos t
      ON t.id = coalesce(m.turno_id, p.turno_id) AND t.empresa_id = c.empresa_id AND t.estado = 'abierto'
    JOIN core.usuarios u ON u.id = t.responsable_id
   WHERE c.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND c.id = ANY (p_cobros) AND c.forma = 'caja' AND c.medio = 'cheque'
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION cuentas_por_cobrar.turno_con_el_cheque(uuid[]) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cuentas_por_cobrar.turno_con_el_cheque(uuid[]) TO arrancar_app;
--> statement-breakpoint
-- Lo que se quita de un recibo es rastro de dinero: no se depura.
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES
  ('cuentas-por-cobrar.retenciones-aplicadas', 'Conservación de libros y documentos (Código de Comercio art. 382; Código Tributario, por confirmar)'),
  ('cuentas-por-cobrar.aplicaciones', 'Conservación de libros y documentos (Código de Comercio art. 382; Código Tributario, por confirmar)'),
  ('cuentas-por-cobrar.aplicaciones-de-abonos', 'Conservación de libros y documentos (Código de Comercio art. 382; Código Tributario, por confirmar)')
ON CONFLICT DO NOTHING;
