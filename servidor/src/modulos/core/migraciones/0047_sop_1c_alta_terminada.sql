-- SOP-1c (docs/modulos/diseno-rls-de-core.md): las cuentas que ya existen quedan con el alta terminada, para que
-- ninguna siga abierta por descuido; desde ahora el final del alta se anota una sola vez y nunca se vacía.
UPDATE core.cuentas SET alta_terminada_en = now() WHERE alta_terminada_en IS NULL;
--> statement-breakpoint
CREATE FUNCTION core.fijar_el_alta_una_sola_vez()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  IF OLD.alta_terminada_en IS NOT NULL AND NEW.alta_terminada_en IS DISTINCT FROM OLD.alta_terminada_en THEN
    RAISE EXCEPTION 'El alta de la cuenta ya terminó: no se reabre ni se cambia.' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END
$$;
--> statement-breakpoint
CREATE TRIGGER fijar_el_alta_una_sola_vez
BEFORE UPDATE OF alta_terminada_en ON core.cuentas
FOR EACH ROW EXECUTE FUNCTION core.fijar_el_alta_una_sola_vez();
