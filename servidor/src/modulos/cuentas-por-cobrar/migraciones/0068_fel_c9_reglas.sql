-- FEL-C9: mientras hay una anulación pedida al certificador, la venta no admite cobros, devoluciones ni notas.
-- El disparador es `security definer` para ver el trámite aunque quien cobra no tenga la caja de la venta.
CREATE FUNCTION cuentas_por_cobrar.impedir_con_anulacion_pedida()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
SET row_security = off
AS $$
DECLARE
  fila jsonb := to_jsonb(NEW);
BEGIN
  IF EXISTS (
    SELECT 1
      FROM cuentas_por_cobrar.tramites_fel t
      JOIN cuentas_por_cobrar.ventas v ON v.id = t.venta_id AND v.empresa_id = t.empresa_id
     WHERE t.empresa_id = NEW.empresa_id
       AND t.estado IN ('en_tramite', 'esperando_confirmacion', 'por_completar')
       AND (v.id = (fila ->> 'venta_id')::uuid OR v.cargo_id = (fila ->> 'cargo_id')::uuid)
  ) THEN
    RAISE EXCEPTION 'anulacion_en_tramite' USING ERRCODE = 'AR012';
  END IF;
  RETURN NEW;
END
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION cuentas_por_cobrar.impedir_con_anulacion_pedida() FROM PUBLIC;
--> statement-breakpoint
CREATE TRIGGER sin_anulacion_pedida BEFORE INSERT ON cuentas_por_cobrar.cobros
FOR EACH ROW EXECUTE FUNCTION cuentas_por_cobrar.impedir_con_anulacion_pedida();
--> statement-breakpoint
CREATE TRIGGER sin_anulacion_pedida BEFORE INSERT ON cuentas_por_cobrar.aplicaciones_de_cobros
FOR EACH ROW EXECUTE FUNCTION cuentas_por_cobrar.impedir_con_anulacion_pedida();
--> statement-breakpoint
CREATE TRIGGER sin_anulacion_pedida BEFORE INSERT ON cuentas_por_cobrar.aplicaciones_de_abonos
FOR EACH ROW EXECUTE FUNCTION cuentas_por_cobrar.impedir_con_anulacion_pedida();
--> statement-breakpoint
CREATE TRIGGER sin_anulacion_pedida BEFORE INSERT ON cuentas_por_cobrar.retenciones_aplicadas
FOR EACH ROW EXECUTE FUNCTION cuentas_por_cobrar.impedir_con_anulacion_pedida();
--> statement-breakpoint
CREATE TRIGGER sin_anulacion_pedida BEFORE INSERT ON cuentas_por_cobrar.devoluciones_de_venta
FOR EACH ROW EXECUTE FUNCTION cuentas_por_cobrar.impedir_con_anulacion_pedida();
--> statement-breakpoint
-- Para avisar antes de declarar: cuántas anulaciones pedidas del mes siguen sin terminar, de todas las cajas.
CREATE FUNCTION cuentas_por_cobrar.anulaciones_en_tramite(inicio date, fin date)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
SET row_security = off
AS $$
  SELECT count(*)::integer
    FROM cuentas_por_cobrar.tramites_fel t
    JOIN cuentas_por_cobrar.ventas v ON v.id = t.venta_id AND v.empresa_id = t.empresa_id
    JOIN cuentas_por_cobrar.certificaciones_fel c ON c.id = v.certificacion_id AND c.empresa_id = v.empresa_id
   WHERE t.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND t.estado IN ('en_tramite', 'esperando_confirmacion')
     AND c.fecha_de_emision BETWEEN inicio AND fin
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION cuentas_por_cobrar.anulaciones_en_tramite(date, date) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cuentas_por_cobrar.anulaciones_en_tramite(date, date) TO arrancar_app;
--> statement-breakpoint
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES
  ('cuentas-por-cobrar.tramites-fel', 'Quién pidió y autorizó anular en la SAT una factura y en qué quedó.')
ON CONFLICT DO NOTHING;
