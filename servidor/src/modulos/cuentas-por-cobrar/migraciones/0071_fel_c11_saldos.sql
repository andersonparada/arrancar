-- FEL-C11: dos reglas sobre el saldo que deja una devolución de una venta certificada.
-- Son `security definer` porque quien devuelve un saldo puede no tener la caja de la venta, y la RLS la escondería.
CREATE FUNCTION cuentas_por_cobrar.abonos_por_regularizar(abonos uuid[])
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
SET row_security = off
AS $$
  SELECT EXISTS (
    SELECT 1
      FROM cuentas_por_cobrar.documentos d
      JOIN cuentas_por_cobrar.devoluciones_de_venta v ON v.id = d.devolucion_de_venta_id AND v.empresa_id = d.empresa_id
     WHERE d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       AND d.id = ANY (abonos)
       AND v.por_regularizar
  )
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION cuentas_por_cobrar.abonos_por_regularizar(uuid[]) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cuentas_por_cobrar.abonos_por_regularizar(uuid[]) TO arrancar_app;
--> statement-breakpoint
-- La nota ya está emitida y falta terminar la devolución: su saldo es justo lo que se va a entregar o dejar a favor.
CREATE FUNCTION cuentas_por_cobrar.abono_de_nota_por_completar(abono uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
SET row_security = off
AS $$
  SELECT EXISTS (
    SELECT 1
      FROM cuentas_por_cobrar.documentos d
      JOIN cuentas_por_cobrar.certificaciones_fel c
        ON c.documento_de_libro_id = d.documento_id AND c.empresa_id = d.empresa_id
      JOIN cuentas_por_cobrar.tramites_fel t ON t.certificacion_id = c.id AND t.empresa_id = c.empresa_id
     WHERE d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       AND d.id = abono
       AND t.clase = 'devolver'
       AND t.estado = 'por_completar'
  )
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION cuentas_por_cobrar.abono_de_nota_por_completar(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cuentas_por_cobrar.abono_de_nota_por_completar(uuid) TO arrancar_app;
--> statement-breakpoint
CREATE FUNCTION cuentas_por_cobrar.impedir_con_nota_por_completar()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
SET row_security = off
AS $$
BEGIN
  IF cuentas_por_cobrar.abono_de_nota_por_completar(NEW.abono_id) THEN
    RAISE EXCEPTION 'nota_por_completar' USING ERRCODE = 'AR013';
  END IF;
  RETURN NEW;
END
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION cuentas_por_cobrar.impedir_con_nota_por_completar() FROM PUBLIC;
--> statement-breakpoint
CREATE TRIGGER sin_nota_por_completar BEFORE INSERT ON cuentas_por_cobrar.aplicaciones_de_abonos
FOR EACH ROW EXECUTE FUNCTION cuentas_por_cobrar.impedir_con_nota_por_completar();
--> statement-breakpoint
CREATE TRIGGER sin_nota_por_completar BEFORE INSERT ON cuentas_por_cobrar.devoluciones_de_saldo
FOR EACH ROW EXECUTE FUNCTION cuentas_por_cobrar.impedir_con_nota_por_completar();
