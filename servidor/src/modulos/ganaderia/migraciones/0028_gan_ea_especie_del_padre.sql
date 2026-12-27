-- GAN-Ea: de qué especie es el macho de un servicio, aunque ya esté en una finca que quien registra el parto no ve (los
-- toros rotan entre fincas). Sin ella, el parto de una yegua o de una burra no sabría si la cría nace mula. Corre como el
-- dueño, con `search_path` vacío; la empresa sale de `app.empresa_id` y solo devuelve la especie. Quien la llama ya leyó
-- el servicio con la RLS de la finca de la hembra.
CREATE OR REPLACE FUNCTION ganaderia.especie_del_toro_del_servicio(servicio uuid)
RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT a.especie
    FROM ganaderia.servicios s
    JOIN ganaderia.animales a ON a.id = s.toro_id AND a.empresa_id = s.empresa_id
   WHERE s.id = servicio
     AND s.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION ganaderia.especie_del_toro_del_servicio(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION ganaderia.especie_del_toro_del_servicio(uuid) TO arrancar_app;
