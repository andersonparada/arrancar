-- PL-8d, revisión (docs/modulos/diseno-planilla.md §37.15, decisión 4). Corre como el dueño de la base.

-- Cerrado el descuento, solo el abono queda protegido: anular un reintegro no perdona nada, baja el saldo. Lo que sí lo
-- impide (una condonación posterior, una planilla que ya lo pagó o un movimiento que Bancos no revierte) lo decide el caso de uso.
CREATE OR REPLACE FUNCTION planilla.proteger_abono_o_reintegro()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF OLD.estado = 'anulado' AND NEW.estado <> 'anulado' THEN
      RAISE EXCEPTION 'abono_o_reintegro_anulado' USING ERRCODE = 'AR010';
    END IF;
    IF NEW.tipo = 'abono' AND OLD.estado <> 'anulado' AND NEW.estado = 'anulado' AND NOT EXISTS (
         SELECT 1 FROM planilla.descuentos_programados d
          WHERE d.id = NEW.descuento_id AND d.estado = 'vigente') THEN
      RAISE EXCEPTION 'abono_de_descuento_cerrado' USING ERRCODE = 'AR010';
    END IF;
    RETURN NEW;
  END IF;
  IF NEW.tipo = 'abono' AND NOT EXISTS (
       SELECT 1 FROM planilla.descuentos_programados d
        WHERE d.id = NEW.descuento_id AND d.clase IN ('anticipo', 'deuda_con_el_patrono') AND d.estado = 'vigente') THEN
    RAISE EXCEPTION 'abono_de_descuento_no_condonable' USING ERRCODE = 'AR010';
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint

-- Los recibos de la planilla que todavía llevan líneas de una novedad de un descuento ya anulada (un reintegro anulado
-- después de calcular): aprobar pagaría un dinero que no se debe. Vale para ordinarias, complementarias y finiquitos.
CREATE FUNCTION planilla.lineas_de_novedades_de_descuentos_anuladas(planilla uuid)
RETURNS bigint
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT count(*)
    FROM planilla.recibos rc
    JOIN planilla.lineas_de_recibo l ON l.recibo_id = rc.id
    JOIN planilla.novedades n ON n.id = l.novedad_id AND n.empresa_id = rc.empresa_id
   WHERE rc.planilla_id = planilla
     AND rc.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND rc.vigente
     AND n.origen = 'descuentos' AND n.estado = 'anulada';
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.lineas_de_novedades_de_descuentos_anuladas(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.lineas_de_novedades_de_descuentos_anuladas(uuid) TO arrancar_app;
