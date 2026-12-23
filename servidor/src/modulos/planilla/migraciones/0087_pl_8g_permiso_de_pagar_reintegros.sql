-- PL-8g (§37.20): quien ya podía registrar reintegros sigue pudiendo pagarlos.
INSERT INTO core.rol_permisos (rol_id, permiso)
SELECT rol_id, 'planilla.descuentos.pagar_reintegros' FROM core.rol_permisos
 WHERE permiso = 'planilla.descuentos.reintegrar'
ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO core.usuario_permisos (usuario_id, cuenta_id, permiso)
SELECT usuario_id, cuenta_id, 'planilla.descuentos.pagar_reintegros' FROM core.usuario_permisos
 WHERE permiso = 'planilla.descuentos.reintegrar'
ON CONFLICT DO NOTHING;
