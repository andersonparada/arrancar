-- CXC-DG §8 (docs/modulos/diseno-ventas-y-caja.md): el dueño de cada empresa. El disparador pone quién y cuándo, impide
-- nombrar a soporte o a quien no trabaja en la empresa y solo deja anotar el retiro una vez.
CREATE FUNCTION core.proteger_duenos_de_empresas()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, core, pg_temp
AS $$
DECLARE
  actor uuid := nullif(current_setting('app.usuario_id', true), '')::uuid;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.retirado_en IS NOT NULL THEN
      RAISE EXCEPTION 'Un dueño no nace retirado.' USING ERRCODE = '23514';
    END IF;
    IF EXISTS (SELECT 1 FROM core.usuarios u WHERE u.id = NEW.usuario_id AND u.es_superacceso) THEN
      RAISE EXCEPTION 'El equipo de soporte no puede ser dueño de una empresa.' USING ERRCODE = '23514';
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM core.empresa_usuarios eu WHERE eu.empresa_id = NEW.empresa_id AND eu.usuario_id = NEW.usuario_id
    ) THEN
      RAISE EXCEPTION 'El dueño debe trabajar en la empresa.' USING ERRCODE = '23514';
    END IF;
    NEW.designado_por := coalesce(actor, NEW.designado_por);
    NEW.designado_en := now();
    RETURN NEW;
  END IF;
  IF OLD.retirado_en IS NOT NULL OR NEW.retirado_en IS NULL THEN
    RAISE EXCEPTION 'Un nombramiento solo se retira, y una sola vez.' USING ERRCODE = '23514';
  END IF;
  NEW.retirado_por := coalesce(actor, NEW.retirado_por);
  NEW.retirado_en := now();
  RETURN NEW;
END
$$;
--> statement-breakpoint
CREATE TRIGGER proteger_duenos_de_empresas
BEFORE INSERT OR UPDATE ON core.duenos_de_empresas
FOR EACH ROW EXECUTE FUNCTION core.proteger_duenos_de_empresas();
--> statement-breakpoint
-- La contraseña de un dueño de cualquier empresa solo la restablece soporte: la pregunta cruza empresas, así que
-- responde únicamente sí o no.
CREATE FUNCTION core.es_dueno_vigente(p_usuario_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, core, pg_temp
AS $$
  SELECT EXISTS (SELECT 1 FROM core.duenos_de_empresas d WHERE d.usuario_id = p_usuario_id AND d.retirado_en IS NULL)
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION core.es_dueno_vigente(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION core.es_dueno_vigente(uuid) TO arrancar_app;
--> statement-breakpoint
-- Desde cuándo es dueño vigente el usuario de la transacción en la empresa activa (nulo si no lo es, está inactivo o no
-- tiene acceso). Bloquea la fila para que un retiro simultáneo no se cruce: `for share` aplicaría la política de
-- cambio, que solo admite a soporte, así que va en una función del dueño de la base.
CREATE FUNCTION core.dueno_vigente_de_la_transaccion()
RETURNS timestamptz
LANGUAGE sql VOLATILE SECURITY DEFINER
SET search_path = pg_catalog, core, pg_temp
AS $$
  SELECT d.designado_en
  FROM core.duenos_de_empresas d
  JOIN core.usuarios u ON u.id = d.usuario_id AND u.activo
  JOIN core.empresa_usuarios eu ON eu.empresa_id = d.empresa_id AND eu.usuario_id = d.usuario_id
  WHERE d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
    AND d.usuario_id = nullif(current_setting('app.usuario_id', true), '')::uuid
    AND d.retirado_en IS NULL
  FOR SHARE OF d
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION core.dueno_vigente_de_la_transaccion() FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION core.dueno_vigente_de_la_transaccion() TO arrancar_app;
--> statement-breakpoint
INSERT INTO core.recursos_de_auditoria_permanente (recurso, motivo)
VALUES ('core.duenos-de-empresas', 'Quién fue dueño de cada empresa decide quién pudo devolver dinero sin otra persona.');
