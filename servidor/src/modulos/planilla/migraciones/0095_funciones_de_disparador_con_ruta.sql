-- R-6: toda función de disparador fija su ruta. Una cascada de llave foránea la ejecutaría como el dueño con la ruta
-- de la sesión, que busca los tipos primero en pg_temp. Su cuerpo solo compara OLD y NEW.
alter function planilla.proteger_pago_de_recibo() set search_path = pg_catalog, pg_temp;
--> statement-breakpoint
-- Solo la llama el disparador `planilla.proteger_condonacion`, que corre como el dueño: la aplicación no la ejecuta.
revoke execute on function planilla.finiquito_tomo_la_relacion_del_descuento(uuid) from arrancar_app;
