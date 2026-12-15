-- PL-9 (revisión): un pago puede mezclar recibos de varias localidades o grupos y quien lo toca solo ve parte de ellos.
-- Estas funciones cuentan sin limitar por alcance (la empresa sale de `app.empresa_id`, nunca de un parámetro) y devuelven
-- solo números: los casos de uso comparan con lo que el usuario ve y exigen verlo todo antes de mostrar montos, anular,
-- generar el archivo o liquidar.

-- Cuántos recibos tiene cada pago (vigentes o no), vistos o no por quien pregunta.
CREATE FUNCTION planilla.recibos_de_los_pagos(pagos uuid[])
RETURNS TABLE (pago_id uuid, total integer)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT pr.pago_id, count(*)::integer FROM planilla.pagos_de_recibos pr
   WHERE pr.pago_id = ANY (pagos)
     AND pr.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
   GROUP BY pr.pago_id;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.recibos_de_los_pagos(uuid[]) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.recibos_de_los_pagos(uuid[]) TO arrancar_app;--> statement-breakpoint

-- S14: las entregas del efectivo de un retiro que siguen sin marcar, estén o no a la vista de quien liquida.
CREATE FUNCTION planilla.entregas_pendientes_del_retiro(retiro uuid)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT count(*)::integer FROM planilla.pagos_de_recibos pr
    JOIN planilla.pagos p ON p.id = pr.pago_id
   WHERE p.retiro_id = retiro
     AND pr.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND p.estado = 'vigente'
     AND pr.vigente
     AND pr.entregado_en IS NULL;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.entregas_pendientes_del_retiro(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.entregas_pendientes_del_retiro(uuid) TO arrancar_app;--> statement-breakpoint

-- Red de seguridad: al confirmar, un pago anulado no conserva recibos vigentes (los que quien anuló no veía). Es la misma
-- función de la 0022 con esa revisión más.
CREATE OR REPLACE FUNCTION planilla.verificar_totales_del_pago()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
DECLARE
  revisado uuid;
  del_pago planilla.pagos%ROWTYPE;
  suma_de_recibos numeric;
  repartido numeric;
  retirado numeric;
BEGIN
  IF TG_TABLE_NAME = 'pagos' THEN revisado := NEW.id; ELSE revisado := NEW.pago_id; END IF;
  SELECT * INTO del_pago FROM planilla.pagos WHERE id = revisado;
  IF NOT FOUND THEN RETURN NULL; END IF;
  IF del_pago.estado <> 'vigente' THEN
    IF EXISTS (SELECT 1 FROM planilla.pagos_de_recibos WHERE pago_id = revisado AND vigente) THEN
      RAISE EXCEPTION 'pago_anulado_con_recibos_vigentes' USING ERRCODE = 'AR010';
    END IF;
    RETURN NULL;
  END IF;
  SELECT coalesce(sum(monto), 0) INTO suma_de_recibos FROM planilla.pagos_de_recibos WHERE pago_id = revisado AND vigente;
  IF suma_de_recibos <> del_pago.monto THEN
    RAISE EXCEPTION 'monto_de_pago_no_cuadra' USING ERRCODE = 'AR010';
  END IF;
  IF del_pago.retiro_id IS NOT NULL THEN
    SELECT coalesce(sum(monto), 0) INTO repartido FROM planilla.pagos WHERE retiro_id = del_pago.retiro_id AND estado = 'vigente';
    SELECT monto INTO retirado FROM planilla.retiros_de_efectivo WHERE id = del_pago.retiro_id;
    IF repartido > retirado THEN RAISE EXCEPTION 'retiro_excedido' USING ERRCODE = 'AR010'; END IF;
  END IF;
  RETURN NULL;
END;
$$;
