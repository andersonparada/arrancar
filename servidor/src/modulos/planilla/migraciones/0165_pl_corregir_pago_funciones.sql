-- «Corregir el pago» (dictamen del contador, 2026-12-26).
-- 1) La constancia anotada por error (firma por huella) se corrige en un pago vigente en efectivo sin banco, sin cambiar
--    cuándo ni quién anotó la entrega. Lo demás sigue como lo dejó la 0155.
CREATE OR REPLACE FUNCTION planilla.proteger_pago_de_recibo()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  estado_del_retiro text;
BEGIN
  IF OLD.entregado_en IS NOT NULL
     AND (NEW.entregado_en, NEW.entregado_por, NEW.constancia) IS DISTINCT FROM (OLD.entregado_en, OLD.entregado_por, OLD.constancia) THEN
    IF OLD.vigente AND NEW.vigente AND NEW.constancia IS NOT NULL
       AND (NEW.entregado_en, NEW.entregado_por) IS NOT DISTINCT FROM (OLD.entregado_en, OLD.entregado_por)
       AND EXISTS (SELECT 1 FROM planilla.pagos g
                    WHERE g.id = OLD.pago_id AND g.empresa_id = OLD.empresa_id
                      AND g.forma = 'efectivo_sin_banco' AND g.estado = 'vigente') THEN
      RETURN NEW;
    END IF;
    IF NOT (OLD.vigente AND NEW.vigente AND NEW.entregado_en IS NULL AND NEW.entregado_por IS NULL AND NEW.constancia IS NULL) THEN
      RAISE EXCEPTION 'entrega_no_se_revierte' USING ERRCODE = 'AR010';
    END IF;
    SELECT r.estado INTO estado_del_retiro
      FROM planilla.pagos p JOIN planilla.retiros_de_efectivo r ON r.id = p.retiro_id
     WHERE p.id = OLD.pago_id AND p.estado = 'vigente'
       FOR SHARE OF r;
    IF estado_del_retiro IS DISTINCT FROM 'abierto' THEN RAISE EXCEPTION 'entrega_no_se_revierte' USING ERRCODE = 'AR010'; END IF;
  END IF;
  IF NOT OLD.vigente AND (NEW.vigente OR NEW.entregado_en IS DISTINCT FROM OLD.entregado_en) THEN
    RAISE EXCEPTION 'pago_anulado_no_cambia' USING ERRCODE = 'AR010';
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint

-- 2) El ISR retenido cuenta en el mes del día en que de verdad se entregó el dinero, no en el de la partida.
CREATE OR REPLACE FUNCTION planilla.isr_retenido_del_mes(mes_retenido date, por text)
RETURNS numeric
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT coalesce(sum(f.monto), 0)
    FROM (
      SELECT l.monto,
             planilla.fecha_de_retencion_del_isr(
               por, r.estado_de_pago, p.fecha_de_devengo, p.fecha_de_pago, p.aprobada_en, coalesce(g.fecha_de_entrega, g.fecha)
             ) AS fecha
        FROM planilla.lineas_de_recibo l
        JOIN planilla.recibos r ON r.id = l.recibo_id AND r.empresa_id = l.empresa_id
        JOIN planilla.planillas p ON p.id = r.planilla_id AND p.empresa_id = r.empresa_id
        LEFT JOIN planilla.pagos_de_recibos pr
               ON pr.recibo_id = r.id AND pr.empresa_id = r.empresa_id AND pr.vigente
        LEFT JOIN planilla.pagos g ON g.id = pr.pago_id AND g.empresa_id = pr.empresa_id AND g.estado = 'vigente'
       WHERE l.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
         AND l.naturaleza = 'isr'
         AND r.vigente
         AND p.estado IN ('aprobada', 'pagada')
    ) f
   WHERE f.fecha >= mes_retenido
     AND f.fecha < (mes_retenido + interval '1 month');
$$;
