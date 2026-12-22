-- PL-8f, novena revisión (docs/modulos/diseno-planilla.md): cómo están las relaciones de la persona frente a un embargo que
-- se registra o se corrige. Corre como el dueño de la base porque el aviso no se calla a quien no ve la localidad o el
-- grupo del finiquito: devuelve solo el caso y la fecha de fin (sin cifras, juzgado ni expediente), de la empresa activa.
-- Casos: `vigente` (la relación no ha terminado hoy); de las terminadas, `sin_aprobar`, `por_pagar` (aprobado sin pagar y la
-- orden entra, con `entra_al_finiquito`), `por_pagar_sin_la_orden`, `pagado_con_orden_anterior` (notificada antes del pago o
-- ese día, con inicio no posterior y sin línea en el recibo), `pagado_sin_retencion_por_hacer` (lo mismo, pero el inicio es
-- posterior al pago o el recibo ya la retuvo) y `pagado_con_orden_posterior`. Sin pago que fechar (`sin_pago`) cuenta la
-- aprobación. `descuento` es nulo al preguntar antes de registrar: entonces la orden se da por entrante.
CREATE FUNCTION planilla.finiquitos_ante_el_embargo(
  trabajador uuid, notificacion date, inicio date, hoy date, descuento uuid)
RETURNS TABLE (fecha_de_fin date, caso text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  WITH relaciones AS (
    SELECT r.id, r.fecha_de_fin
      FROM planilla.relaciones_laborales r
     WHERE r.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       AND r.trabajador_id = trabajador
  ), finiquitos AS (
    SELECT r.id AS relacion_id,
           bool_or(rc.estado_de_pago = 'pendiente') AS pendiente,
           max(coalesce(
             (SELECT max(pg.fecha)
                FROM planilla.pagos_de_recibos pr
                JOIN planilla.pagos pg ON pg.id = pr.pago_id
               WHERE pr.recibo_id = rc.id AND pr.vigente AND pg.estado = 'vigente'),
             (p.aprobada_en AT TIME ZONE 'America/Guatemala')::date)) AS pagado_el,
           bool_or(EXISTS (SELECT 1 FROM planilla.lineas_de_recibo l
                            WHERE l.recibo_id = rc.id AND l.descuento_programado_id = descuento)) AS ya_retenido
      FROM relaciones r
      JOIN planilla.recibos rc ON rc.relacion_id = r.id AND rc.vigente
      JOIN planilla.planillas p ON p.id = rc.planilla_id AND p.tipo = 'finiquito' AND p.estado IN ('aprobada', 'pagada')
     GROUP BY r.id
  )
  SELECT r.fecha_de_fin, 'vigente'
    FROM relaciones r
   WHERE r.fecha_de_fin IS NULL OR r.fecha_de_fin >= hoy
  UNION ALL
  SELECT r.fecha_de_fin,
         CASE
           WHEN f.relacion_id IS NULL THEN 'sin_aprobar'
           WHEN f.pendiente THEN
             CASE WHEN descuento IS NULL OR planilla.entra_al_finiquito(descuento, r.fecha_de_fin, hoy)
                  THEN 'por_pagar' ELSE 'por_pagar_sin_la_orden' END
           WHEN notificacion > f.pagado_el THEN 'pagado_con_orden_posterior'
           WHEN inicio > f.pagado_el OR f.ya_retenido THEN 'pagado_sin_retencion_por_hacer'
           ELSE 'pagado_con_orden_anterior'
         END
    FROM relaciones r
    LEFT JOIN finiquitos f ON f.relacion_id = r.id
   WHERE r.fecha_de_fin IS NOT NULL AND (r.fecha_de_fin < hoy OR f.relacion_id IS NOT NULL)
   ORDER BY 1 DESC NULLS FIRST;
$$;--> statement-breakpoint

REVOKE EXECUTE ON FUNCTION planilla.finiquitos_ante_el_embargo(uuid, date, date, date, uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.finiquitos_ante_el_embargo(uuid, date, date, date, uuid) TO arrancar_app;
