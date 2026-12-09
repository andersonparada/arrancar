-- CU-2: si un cultivo tiene ciclos o plantaciones, para negar el cambio de su clase o de su tratamiento de siembra.
--
-- Mira TODOS los ciclos de la empresa, también los de localidades que el usuario no ve: con la seguridad por alcance de
-- cada localidad un usuario sin esa localidad recibiría «no está en uso» y cambiaría la clase dejando ciclos anuales en
-- un cultivo permanente. Por eso corre como el dueño (`security definer`, sin RLS), con `search_path` vacío; la empresa
-- sale de `app.empresa_id` (la fija la unidad de trabajo), nunca de un parámetro, y devuelve solo un sí o un no.
-- Repetible: `CREATE OR REPLACE` conserva los permisos.
CREATE OR REPLACE FUNCTION cultivos.cultivo_en_uso(cultivo uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM cultivos.ciclos c
     WHERE c.cultivo_id = cultivo
       AND c.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
  ) OR EXISTS (
    SELECT 1 FROM cultivos.plantaciones p
     WHERE p.cultivo_id = cultivo
       AND p.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
  )
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.cultivo_en_uso(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cultivos.cultivo_en_uso(uuid) TO arrancar_app;
