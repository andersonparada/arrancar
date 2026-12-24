-- SOP-1c (docs/modulos/diseno-rls-de-core.md, respuesta del representante del 2026-12-24): a quién puede recuperar
-- soporte. Solo a quien hoy tiene acceso total en la cuenta y además es el propietario del alta, o recibió ese acceso
-- de la empresa después del alta, o alguien de la empresa con acceso total le puso contraseña después. Con el alta
-- abierta, al propietario del alta (o a quien tenga acceso total si la cuenta no lo tiene).
CREATE FUNCTION core.soporte_puede_recuperar(p_usuario uuid, p_cuenta uuid)
RETURNS boolean
LANGUAGE sql STABLE
SET search_path = pg_catalog, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM core.cuentas c
    JOIN core.usuario_roles ur ON ur.cuenta_id = c.id AND ur.usuario_id = p_usuario
    JOIN core.roles r ON r.id = ur.rol_id AND r.acceso_total
    WHERE c.id = p_cuenta
      AND (
        c.propietario_del_alta_id = p_usuario
        OR (c.alta_terminada_en IS NULL AND c.propietario_del_alta_id IS NULL)
        OR ur.creado_en > c.alta_terminada_en
        OR EXISTS (
          SELECT 1 FROM core.contrasenas_puestas_por_la_empresa p
          WHERE p.cuenta_id = c.id AND p.usuario_id = p_usuario AND p.puesta_en > c.alta_terminada_en
        )
      )
  )
$$;
--> statement-breakpoint
-- Un usuario que ya existe solo puede ser propietario de una cuenta nueva si soporte lo puede recuperar en todas las
-- que ya tiene (o es el propietario de un alta todavía abierta). Cruza cuentas: por eso es `security definer`, solo
-- responde sí o no y exige una transacción de superacceso.
CREATE FUNCTION core.puede_abrirsele_otra_cuenta(p_usuario uuid)
RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  IF NOT core.transaccion_de_superacceso() THEN
    RAISE EXCEPTION 'Solo el superacceso da de alta cuentas.' USING ERRCODE = '42501';
  END IF;
  RETURN NOT EXISTS (
    SELECT 1
    FROM core.empresa_usuarios eu
    JOIN core.empresas e ON e.id = eu.empresa_id
    JOIN core.cuentas c ON c.id = e.cuenta_id
    WHERE eu.usuario_id = p_usuario
      AND NOT coalesce(c.alta_terminada_en IS NULL AND c.propietario_del_alta_id = p_usuario, false)
      AND NOT core.soporte_puede_recuperar(p_usuario, c.id)
  );
END
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION core.puede_abrirsele_otra_cuenta(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION core.puede_abrirsele_otra_cuenta(uuid) TO arrancar_app;
--> statement-breakpoint
-- La fecha que dice «la empresa conoce a esta persona» no la puede escribir soporte: ni con sus datos ni con otros.
CREATE FUNCTION core.sellar_contrasena_puesta_por_la_empresa()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  autor uuid := nullif(current_setting('app.usuario_id', true), '')::uuid;
BEGIN
  IF core.transaccion_de_superacceso() OR autor IS NULL OR autor = NEW.usuario_id OR NOT EXISTS (
    SELECT 1 FROM core.usuario_roles ur
    JOIN core.roles r ON r.id = ur.rol_id AND r.acceso_total
    WHERE ur.cuenta_id = NEW.cuenta_id AND ur.usuario_id = autor
  ) THEN
    RAISE EXCEPTION 'Solo otra persona de la empresa con acceso total lo deja anotado.' USING ERRCODE = '42501';
  END IF;
  NEW.puesta_por := autor;
  NEW.puesta_en := now();
  RETURN NEW;
END
$$;
--> statement-breakpoint
CREATE TRIGGER sellar_contrasena_puesta_por_la_empresa
BEFORE INSERT OR UPDATE ON core.contrasenas_puestas_por_la_empresa
FOR EACH ROW EXECUTE FUNCTION core.sellar_contrasena_puesta_por_la_empresa();
--> statement-breakpoint
-- El aviso nace sin «Entendido» y con la hora de la base; solo su destinatario lo marca, una vez, y nunca soporte.
CREATE FUNCTION core.proteger_aviso_de_la_cuenta()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.ocurrido_en := now();
    NEW.entendido_en := NULL;
    RETURN NEW;
  END IF;
  IF core.transaccion_de_superacceso()
     OR OLD.usuario_id IS DISTINCT FROM nullif(current_setting('app.usuario_id', true), '')::uuid THEN
    RAISE EXCEPTION 'Cada persona marca su propio aviso.' USING ERRCODE = '42501';
  END IF;
  NEW.entendido_en := coalesce(OLD.entendido_en, now());
  RETURN NEW;
END
$$;
--> statement-breakpoint
CREATE TRIGGER proteger_aviso_de_la_cuenta
BEFORE INSERT OR UPDATE ON core.avisos_de_la_cuenta
FOR EACH ROW EXECUTE FUNCTION core.proteger_aviso_de_la_cuenta();
--> statement-breakpoint
-- La marca «el cambio se le pide al entrar a esta cuenta» solo se enciende: se suma a las altas que quedan abiertas
-- porque no se pudo anular en ellas (inactivas), y nadie la apaga.
CREATE FUNCTION core.no_apagar_el_estreno_de_la_cuenta()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  IF OLD.propietario_ya_existia AND NOT NEW.propietario_ya_existia AND current_user = 'arrancar_app' THEN
    RAISE EXCEPTION 'El cambio pendiente de una cuenta no se apaga.' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END
$$;
--> statement-breakpoint
CREATE TRIGGER no_apagar_el_estreno_de_la_cuenta
BEFORE UPDATE OF propietario_ya_existia ON core.cuentas
FOR EACH ROW EXECUTE FUNCTION core.no_apagar_el_estreno_de_la_cuenta();
