-- PL-8g (§37.20 F): desde aquí todo anticipo en efectivo lleva su entrega con constancia.
CREATE FUNCTION planilla.exigir_entrega_del_anticipo()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, planilla
AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM planilla.entregas_de_anticipos e
                  WHERE e.descuento_id = NEW.id AND e.vigente AND e.entregado_en IS NOT NULL AND e.forma = NEW.forma_de_pago) THEN
    RAISE EXCEPTION 'anticipo_sin_entrega' USING ERRCODE = 'AR010';
  END IF;
  RETURN NULL;
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.exigir_entrega_del_anticipo() FROM PUBLIC;
--> statement-breakpoint
CREATE CONSTRAINT TRIGGER exigir_entrega_al_crear AFTER INSERT ON planilla.descuentos_programados
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN (NEW.forma_de_pago IN ('efectivo_sin_banco', 'efectivo_de_retiro'))
  EXECUTE FUNCTION planilla.exigir_entrega_del_anticipo();
--> statement-breakpoint
CREATE CONSTRAINT TRIGGER exigir_entrega_al_pagar AFTER UPDATE ON planilla.descuentos_programados
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW
  WHEN (NEW.forma_de_pago IN ('efectivo_sin_banco', 'efectivo_de_retiro') AND NEW.forma_de_pago IS DISTINCT FROM OLD.forma_de_pago)
  EXECUTE FUNCTION planilla.exigir_entrega_del_anticipo();
