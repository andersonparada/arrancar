-- CXC-5: al rechazar un cheque de la caja se pregunta si ya salió, solo si su turno sigue abierto y en él se esperan
-- todavía cheques por ese monto o más (ecuación del turno, §5.2: `dominio/esperado-del-turno.ts`).
--
-- Quien rechaza puede no tener asignada esa caja y `turnos` solo se ve en las cajas asignadas, así que la consulta corre
-- como el dueño (`security definer`, sin RLS), con `search_path` vacío. La empresa sale de `app.empresa_id`, nunca de un
-- parámetro, y solo devuelve el nombre de quien responde por el turno: ningún monto ni cuál es la caja.
CREATE FUNCTION cuentas_por_cobrar.turno_con_el_cheque(p_cobros uuid[])
RETURNS TABLE (responsable text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
SET row_security = off
AS $$
  WITH del_cheque AS (
    SELECT coalesce(m.turno_id, p.turno_id) AS turno_id, sum(c.monto) AS monto
      FROM cuentas_por_cobrar.cobros c
      LEFT JOIN cuentas_por_cobrar.movimientos_de_caja m
        ON m.id = c.movimiento_de_caja_id AND m.empresa_id = c.empresa_id
      LEFT JOIN cuentas_por_cobrar.pagos_de_venta p ON p.id = c.pago_de_venta_id AND p.empresa_id = c.empresa_id
     WHERE c.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       AND c.id = ANY (p_cobros) AND c.forma = 'caja' AND c.medio = 'cheque'
     GROUP BY 1
  ),
  cheques_del_turno AS (
    SELECT p.turno_id, p.medio_id, p.monto
      FROM cuentas_por_cobrar.pagos_de_venta p
      JOIN del_cheque d ON d.turno_id = p.turno_id
     WHERE p.vigente
    UNION ALL
    SELECT m.turno_id, m.medio_id,
           CASE WHEN m.tipo IN ('ingreso', 'abono_de_cartera') THEN m.monto ELSE -m.monto END
      FROM cuentas_por_cobrar.movimientos_de_caja m
      JOIN del_cheque d ON d.turno_id = m.turno_id
     WHERE m.estado = 'vigente'
  )
  SELECT coalesce(nullif(trim(u.nombres || ' ' || u.apellidos), ''), u.usuario)
    FROM del_cheque d
    JOIN cuentas_por_cobrar.turnos t ON t.id = d.turno_id AND t.estado = 'abierto'
    JOIN core.usuarios u ON u.id = t.responsable_id
   WHERE d.monto <= (
     SELECT coalesce(sum(x.monto), 0)
       FROM cheques_del_turno x
       JOIN cuentas_por_cobrar.medios_de_pago mp ON mp.id = x.medio_id
      WHERE x.turno_id = d.turno_id AND NOT mp.es_efectivo AND mp.clave_de_sistema = 'cheque'
   )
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
