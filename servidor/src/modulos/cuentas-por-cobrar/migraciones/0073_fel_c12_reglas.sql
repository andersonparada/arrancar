-- FEL-C12: con un trámite vivo no se pide una nota, y con una nota esperando al certificador la venta ni se anula ni se
-- devuelve. El disparador es `security definer` para ver la nota aunque quien devuelve no tenga la caja de la venta.
CREATE TRIGGER sin_anulacion_pedida BEFORE INSERT ON cuentas_por_cobrar.notas_de_venta
FOR EACH ROW EXECUTE FUNCTION cuentas_por_cobrar.impedir_con_anulacion_pedida();
--> statement-breakpoint
CREATE FUNCTION cuentas_por_cobrar.impedir_con_nota_pedida()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
SET row_security = off
AS $$
BEGIN
  IF EXISTS (
    SELECT 1
      FROM cuentas_por_cobrar.notas_de_venta n
     WHERE n.empresa_id = NEW.empresa_id
       AND n.venta_id = NEW.venta_id
       AND n.estado = 'en_tramite'
  ) THEN
    RAISE EXCEPTION 'nota_en_tramite' USING ERRCODE = 'AR014';
  END IF;
  RETURN NEW;
END
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION cuentas_por_cobrar.impedir_con_nota_pedida() FROM PUBLIC;
--> statement-breakpoint
CREATE TRIGGER sin_nota_pedida BEFORE INSERT ON cuentas_por_cobrar.tramites_fel
FOR EACH ROW EXECUTE FUNCTION cuentas_por_cobrar.impedir_con_nota_pedida();
--> statement-breakpoint
CREATE TRIGGER sin_nota_pedida BEFORE INSERT ON cuentas_por_cobrar.devoluciones_de_venta
FOR EACH ROW EXECUTE FUNCTION cuentas_por_cobrar.impedir_con_nota_pedida();
--> statement-breakpoint
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES
  ('cuentas-por-cobrar.notas-de-venta', 'Quién pidió una nota de débito o rebajó una venta facturada, y por qué.')
ON CONFLICT DO NOTHING;
