-- PL-8f, décima revisión (docs/modulos/diseno-planilla.md): todo descuento programado vive en la localidad y el grupo de la
-- ficha de la persona, ninguno se omite en silencio y el candado del finiquito ve el embargo que empieza después de calcular.
-- Corre como el dueño de la base.

-- A. Los descuentos que quedaron en otra ubicación vuelven a la de su ficha. No toca montos, recibos ni planillas.
UPDATE planilla.descuentos_programados d
   SET localidad_id = t.localidad_id, grupo_de_pago_id = t.grupo_de_pago_id, actualizado_en = now()
  FROM planilla.trabajadores t
 WHERE t.id = d.trabajador_id
   AND t.empresa_id = d.empresa_id
   AND t.grupo_de_pago_id IS NOT NULL
   AND (d.localidad_id <> t.localidad_id OR d.grupo_de_pago_id <> t.grupo_de_pago_id);--> statement-breakpoint

-- B. Cuántos descuentos vigentes tienen esas personas, sin limitar por localidad ni grupo: solo el número. El cálculo lo
--    compara con los que el usuario ve.
CREATE FUNCTION planilla.descuentos_vigentes_de(trabajadores uuid[])
RETURNS bigint
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT count(*)
    FROM planilla.descuentos_programados d
   WHERE d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND d.trabajador_id = ANY (trabajadores)
     AND d.estado = 'vigente';
$$;--> statement-breakpoint

-- C. El candado. Además de lo cambiado después de calcular, en el finiquito bloquea el embargo vigente que empieza después
--    del día del cálculo y de la fecha de fin, cuando al día de aprobar ya entra: el cálculo no pudo considerarlo.
CREATE OR REPLACE FUNCTION planilla.descuentos_cambiados_tras_calcular(planilla uuid)
RETURNS bigint
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT count(*)
    FROM planilla.planillas p
    JOIN planilla.descuentos_programados d ON d.empresa_id = p.empresa_id
   WHERE p.id = planilla
     AND p.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND p.tipo <> 'complementaria'
     AND ((d.actualizado_en > p.calculada_en
           AND (EXISTS (SELECT 1 FROM planilla.lineas_de_recibo l
                          JOIN planilla.recibos rc ON rc.id = l.recibo_id
                         WHERE l.descuento_programado_id = d.id AND rc.planilla_id = p.id AND rc.vigente)
             OR (d.estado = 'vigente'
                 AND EXISTS (
                   SELECT 1 FROM planilla.recibos rc
                    WHERE rc.planilla_id = p.id AND rc.trabajador_id = d.trabajador_id AND rc.vigente
                      AND CASE
                            WHEN p.tipo = 'finiquito' THEN planilla.entra_al_finiquito(
                              d.id, rc.periodo_hasta, greatest(p.hasta, (now() AT TIME ZONE 'America/Guatemala')::date))
                            ELSE d.fecha_de_inicio <= p.hasta END))))
       OR (p.tipo = 'finiquito'
           AND d.estado = 'vigente'
           AND d.clase IN ('embargo_alimentos', 'embargo_comun')
           AND EXISTS (
             SELECT 1 FROM planilla.recibos rc
              WHERE rc.planilla_id = p.id AND rc.trabajador_id = d.trabajador_id AND rc.vigente
                AND d.fecha_de_inicio > greatest((p.calculada_en AT TIME ZONE 'America/Guatemala')::date, rc.periodo_hasta)
                AND planilla.entra_al_finiquito(d.id, rc.periodo_hasta, (now() AT TIME ZONE 'America/Guatemala')::date))));
$$;--> statement-breakpoint

COMMENT ON FUNCTION planilla.entra_al_finiquito(uuid, date, date) IS
  'Si el descuento entra al finiquito de una relación que termina en `fin`. Un embargo entra si su fecha_de_inicio (no la de notificación) no pasa del corte.';--> statement-breakpoint

REVOKE EXECUTE ON FUNCTION planilla.descuentos_vigentes_de(uuid[]) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.descuentos_vigentes_de(uuid[]) TO arrancar_app;
