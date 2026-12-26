-- ALTA-4 (§24.10-Z.2): toda contraseña que una persona le pone a otra es temporal, también la inicial. No hay columna
-- nueva: se marca a quien tiene una que no consta que sea suya. Vale el último cambio de la auditoría; si lo hizo otra
-- persona, o no hay ninguno, deberá cambiarla al entrar. Soporte queda fuera (nunca autoriza).
UPDATE core.usuarios u SET debe_cambiar_contrasena = true
WHERE NOT u.es_superacceso AND NOT u.debe_cambiar_contrasena
  AND (SELECT a.usuario_id FROM core.auditoria a
       WHERE a.recurso = 'core.usuarios' AND a.accion = 'cambiar_contrasena'
         AND a.registro_id = u.id::text
       ORDER BY a.creado_en DESC LIMIT 1) IS DISTINCT FROM u.id;
