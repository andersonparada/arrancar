-- ASU-EMP, revisión: inactivar un asueto también marca las planillas calculadas que lo traían. Si no, al eliminarlo o
-- reactivarlo con otra fecha ya no quedaba nada que obligara a calcular de nuevo.
CREATE OR REPLACE FUNCTION planilla.marcar_planillas_del_asueto()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
BEGIN
  IF NOT (OLD.activo OR OLD.inactivo_desde IS NOT NULL) THEN
    RETURN NULL;
  END IF;
  IF TG_OP = 'UPDATE' THEN
    IF (NEW.localidad_id, NEW.repeticion, NEW.mes, NEW.dia, NEW.fecha, NEW.activo, NEW.inactivo_desde)
         IS NOT DISTINCT FROM
       (OLD.localidad_id, OLD.repeticion, OLD.mes, OLD.dia, OLD.fecha, OLD.activo, OLD.inactivo_desde) THEN
      RETURN NULL;
    END IF;
  END IF;
  UPDATE planilla.planillas p
     SET asuetos_de_empresa_movidos_en = now()
   WHERE p.empresa_id = OLD.empresa_id AND p.estado IN ('borrador', 'calculada') AND p.calculada_en IS NOT NULL
     AND p.tipo IN ('ordinaria', 'complementaria')
     AND EXISTS (SELECT 1 FROM planilla.dias_del_asueto(OLD, p.desde - 6, p.hasta) AS cuando
                  WHERE EXISTS (SELECT 1 FROM planilla.con_el_asueto(OLD, p.grupo_de_pago_id, cuando)));
  RETURN NULL;
END $$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.marcar_planillas_del_asueto() FROM PUBLIC;
