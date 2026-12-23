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
-- Lo cosechado de un artículo en un ciclo, por día y por parcela anotada (nula si no se sabe), para la renta en
-- porcentaje. Se lee sin el alcance de bodegas de quien pregunta y solo de la empresa activa.
CREATE OR REPLACE FUNCTION cultivos.cosechado_del_articulo_por_parcela(ciclo uuid, articulo uuid)
RETURNS TABLE (fecha date, parcela_id uuid, cantidad numeric)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT c.fecha, c.parcela_id, sum(r.cantidad)
    FROM cultivos.cosechas c
    JOIN cultivos.renglones_de_cosecha r ON r.cosecha_id = c.id AND r.empresa_id = c.empresa_id
   WHERE c.ciclo_id = ciclo AND c.estado = 'vigente' AND r.articulo_id = articulo
     AND c.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
   GROUP BY c.fecha, c.parcela_id
   ORDER BY c.fecha, c.parcela_id
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.cosechado_del_articulo_por_parcela(uuid, uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cultivos.cosechado_del_articulo_por_parcela(uuid, uuid) TO arrancar_app;
