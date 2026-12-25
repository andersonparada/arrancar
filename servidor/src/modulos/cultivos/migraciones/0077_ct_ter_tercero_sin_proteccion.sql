-- CT-TER-B: decir de quién es el dinero de un movimiento con costo asignado no toca dinero, fecha ni costo, así que el
-- disparador de CT-ORI (0058) deja de activarse por `tercero_id`. Lo demás sigue protegido igual.
DROP TRIGGER cultivos_proteger_movimiento ON bancos.movimientos;--> statement-breakpoint
CREATE TRIGGER cultivos_proteger_movimiento AFTER UPDATE ON bancos.movimientos
  FOR EACH ROW
  WHEN ((to_jsonb(OLD.*) - '{referencia,conciliacion_id,tercero_id,actualizado_en,actualizado_por}'::text[])
        IS DISTINCT FROM (to_jsonb(NEW.*) - '{referencia,conciliacion_id,tercero_id,actualizado_en,actualizado_por}'::text[]))
  EXECUTE FUNCTION cultivos.proteger_movimiento_con_asignaciones();
