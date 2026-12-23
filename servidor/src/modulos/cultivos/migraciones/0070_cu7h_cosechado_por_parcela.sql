-- CU-7h: los ciclos que ya tenían alguna cosecha (vigente o anulada) se calcularon repartiendo todo por área, así que
-- quedan con esa base. No se rellenan parcelas ni se recalculan ciclos cerrados. Repetible: solo toca ciclos sin base.
UPDATE cultivos.ciclos AS c
   SET base_de_la_cosecha = 'area_sembrada'
 WHERE c.base_de_la_cosecha IS NULL
   AND EXISTS (SELECT 1 FROM cultivos.cosechas co WHERE co.ciclo_id = c.id);--> statement-breakpoint
-- La base copiada en el ciclo se fija una sola vez, de vacía a llena, como la configuración de las cosechas (0051).
CREATE OR REPLACE FUNCTION cultivos.proteger_base_de_la_cosecha() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF OLD.base_de_la_cosecha IS NOT NULL AND NEW.base_de_la_cosecha IS DISTINCT FROM OLD.base_de_la_cosecha THEN
    RAISE EXCEPTION 'La base de la renta copiada en el ciclo no se puede cambiar una vez fijada.'
      USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint
CREATE TRIGGER "ciclos_base_de_la_cosecha_fija"
  BEFORE UPDATE OF base_de_la_cosecha ON "cultivos"."ciclos"
  FOR EACH ROW EXECUTE FUNCTION cultivos.proteger_base_de_la_cosecha();--> statement-breakpoint
-- Lo cosechado se lee de una sola función (`diseno-cultivos.md`, CU-7h, hallazgos de la revisión): la de CU-5de suma
-- ahora también la parcela anotada (nula si no se sabe). Como cambia lo que devuelve, se borra y se crea de nuevo, con
-- los mismos permisos. Solo de la empresa activa y sin el alcance de bodegas de quien pregunta.
DROP FUNCTION cultivos.renglones_cosechados_del_ciclo(uuid);--> statement-breakpoint
CREATE FUNCTION cultivos.renglones_cosechados_del_ciclo(ciclo uuid)
RETURNS TABLE (articulo_id uuid, parcela_id uuid, fecha date, papel text, cantidad numeric)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT r.articulo_id, c.parcela_id, c.fecha, r.papel, sum(r.cantidad)
    FROM cultivos.cosechas c
    JOIN cultivos.renglones_de_cosecha r ON r.cosecha_id = c.id AND r.empresa_id = c.empresa_id
   WHERE c.ciclo_id = ciclo AND c.estado = 'vigente'
     AND c.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
   GROUP BY r.articulo_id, c.parcela_id, c.fecha, r.papel
   ORDER BY r.articulo_id, c.fecha, c.parcela_id, r.papel
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.renglones_cosechados_del_ciclo(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cultivos.renglones_cosechados_del_ciclo(uuid) TO arrancar_app;
