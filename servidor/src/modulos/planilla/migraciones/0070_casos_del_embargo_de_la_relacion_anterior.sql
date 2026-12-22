-- La función `embargo_de_una_relacion_anterior` ya no devuelve un booleano: devuelve los casos que hay, para que el aviso
-- de la ficha diga qué hacer en cada uno (PL-8f, cuarta revisión): `vigente` (se retiene también en la relación nueva, no se
-- registra otra vez) y `terminado_con_saldo` (terminó con la relación y quedó saldo sin cubrir: confirmar con el juzgado y,
-- si sigue, registrarlo otra vez). Un arreglo vacío es que no hay ninguno. Sigue sin cifras, juzgado ni expediente.
DROP FUNCTION planilla.embargo_de_una_relacion_anterior(uuid, date);--> statement-breakpoint

CREATE FUNCTION planilla.embargo_de_una_relacion_anterior(trabajador uuid, relacion_vigente_desde date)
RETURNS text[]
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  WITH anteriores AS (
    SELECT d.*
      FROM planilla.descuentos_programados d
     WHERE d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       AND d.trabajador_id = trabajador
       AND d.clase IN ('embargo_alimentos', 'embargo_comun')
       AND d.fecha_de_inicio < relacion_vigente_desde
  )
  SELECT array_remove(ARRAY[
    CASE WHEN EXISTS (SELECT 1 FROM anteriores d WHERE d.estado = 'vigente') THEN 'vigente' END,
    CASE WHEN EXISTS (
      SELECT 1 FROM anteriores d
       WHERE d.estado = 'terminado'
         AND EXISTS (SELECT 1 FROM planilla.planillas p
                      WHERE p.id = d.cubierto_en_planilla_id AND p.tipo = 'finiquito')
         AND (d.monto_total IS NULL
              OR d.monto_total > coalesce((
                   SELECT sum(l.monto)
                     FROM planilla.lineas_de_recibo l
                     JOIN planilla.recibos rc ON rc.id = l.recibo_id
                     JOIN planilla.planillas p2 ON p2.id = rc.planilla_id
                    WHERE l.descuento_programado_id = d.id AND rc.vigente
                      AND p2.estado IN ('aprobada', 'pagada')), 0))
    ) THEN 'terminado_con_saldo' END
  ], NULL);
$$;--> statement-breakpoint

REVOKE EXECUTE ON FUNCTION planilla.embargo_de_una_relacion_anterior(uuid, date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.embargo_de_una_relacion_anterior(uuid, date) TO arrancar_app;
