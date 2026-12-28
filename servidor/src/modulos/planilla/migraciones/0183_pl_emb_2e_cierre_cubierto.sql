-- PL-EMB-2e (docs/modulos/diseno-planilla.md §43.20): un embargo con el total cubierto se cierra al autorizar su
-- corrección, aunque no haya nada que devolver: vigente, seguiría contando como alimentos presentes y le bajaría el límite
-- a los demás. La planilla del cierre puede ser la de una orden a la que continúa.
CREATE OR REPLACE FUNCTION planilla.ajustar_cierre_por_devolucion(la_orden uuid)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  d planilla.descuentos_programados%ROWTYPE;
  saldo numeric(14, 2);
  ultima uuid;
  antes jsonb;
BEGIN
  SELECT * INTO d FROM planilla.descuentos_programados x
   WHERE x.id = la_orden AND x.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND x.clase IN ('embargo_alimentos', 'embargo_comun') AND x.monto_total IS NOT NULL FOR UPDATE;
  IF d.id IS NULL THEN RETURN NULL; END IF;
  antes := planilla.foto_de_descuento(d);
  saldo := d.monto_total - planilla.retenido_antes_en_la_cadena(d.id, NULL)
    - (SELECT coalesce(sum(l.monto), 0) FROM planilla.aportes_de_los_descuentos() l
         JOIN planilla.recibos rc ON rc.id = l.recibo_id AND rc.vigente
         JOIN planilla.planillas p ON p.id = rc.planilla_id AND p.estado IN ('aprobada', 'pagada')
        WHERE l.descuento_id = d.id)
    - (SELECT coalesce(sum(CASE a.tipo WHEN 'abono' THEN a.monto ELSE -a.monto END), 0)
         FROM planilla.abonos_y_reintegros a WHERE a.descuento_id = d.id AND a.estado IN ('vigente', 'por_pagar'));
  IF d.estado = 'terminado' AND d.causa_del_cierre = 'planilla' AND saldo > 0 AND NOT planilla.cerrado_por_finiquito(d.id)
     AND planilla.cese_de_la_orden(d.id) IS NULL THEN
    UPDATE planilla.descuentos_programados
       SET estado = 'vigente', cubierto_en_planilla_id = NULL, causa_del_cierre = NULL, actualizado_en = now()
     WHERE id = d.id;
    RETURN antes;
  END IF;
  IF d.estado <> 'vigente' OR saldo > 0 THEN
    RETURN NULL;
  END IF;
  SELECT p.id INTO ultima FROM planilla.lineas_de_recibo l
    JOIN planilla.recibos rc ON rc.id = l.recibo_id AND rc.vigente
    JOIN planilla.planillas p ON p.id = rc.planilla_id AND p.estado IN ('aprobada', 'pagada')
   WHERE l.descuento_programado_id = d.id OR l.descuento_programado_id IN (SELECT planilla.antecesoras(d.id))
   ORDER BY p.fecha_de_devengo DESC, p.id DESC LIMIT 1;
  IF ultima IS NULL THEN RETURN NULL; END IF;
  UPDATE planilla.descuentos_programados
     SET estado = 'terminado', cubierto_en_planilla_id = ultima, causa_del_cierre = 'planilla', actualizado_en = now()
   WHERE id = d.id;
  RETURN antes;
END;
$$;
