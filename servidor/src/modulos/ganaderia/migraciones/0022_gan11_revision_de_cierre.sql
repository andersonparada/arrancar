-- GAN-11: la respuesta de Ganadería a `empresas.revisar_cierre_de_carga` (`diseno-ganaderia.md` §8). Cuenta, de **todas** las
-- fincas de la empresa (no solo las que ve quien cierra la carga), los animales que estaban en el hato al corte y no tienen
-- pesaje el día de su alta: el peso al alta hace falta para valorar el hato en GA-2. Corre como el dueño, con `search_path`
-- vacío; la empresa sale de `app.empresa_id`.
CREATE OR REPLACE FUNCTION ganaderia.cabezas_sin_peso_al_alta(p_corte date)
RETURNS integer
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT count(*)::int
    FROM ganaderia.animales a
    LEFT JOIN ganaderia.bajas b ON b.animal_id = a.id AND b.empresa_id = a.empresa_id AND b.estado = 'vigente'
   WHERE a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND a.fecha_de_alta <= p_corte AND (b.id IS NULL OR b.fecha > p_corte)
     AND NOT EXISTS (
       SELECT 1 FROM ganaderia.pesajes p
        WHERE p.animal_id = a.id AND p.empresa_id = a.empresa_id AND p.fecha = a.fecha_de_alta
     )
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION ganaderia.cabezas_sin_peso_al_alta(date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION ganaderia.cabezas_sin_peso_al_alta(date) TO arrancar_app;
