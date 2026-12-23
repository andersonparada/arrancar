-- R-6: toda función de disparador fija su ruta. Una cascada de llave foránea la ejecutaría como el dueño con la ruta
-- de la sesión, que busca los tipos primero en pg_temp. Su cuerpo solo compara OLD y NEW.
alter function planilla.proteger_pago_de_recibo() set search_path = pg_catalog, pg_temp;
