-- PL-8g (§37.25, 5): quien ya podía reprocesar hechos puede marcar resuelto el pendiente que atendió a mano.
INSERT INTO core.rol_permisos (rol_id, permiso)
SELECT rol_id, 'contabilidad.hechos.resolver' FROM core.rol_permisos
 WHERE permiso = 'contabilidad.hechos.reprocesar'
ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO core.usuario_permisos (usuario_id, cuenta_id, permiso)
SELECT usuario_id, cuenta_id, 'contabilidad.hechos.resolver' FROM core.usuario_permisos
 WHERE permiso = 'contabilidad.hechos.reprocesar'
ON CONFLICT DO NOTHING;
