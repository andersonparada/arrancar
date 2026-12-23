-- PL-DIA-3: funciones de «ya se usó», protección de las formas de pago, permisos y auditoría permanente de las labores.
-- Las tres funciones miran toda la empresa (quien no ve una finca recibiría «no está en uso») y devuelven solo sí o no, o
-- una fecha. Todavía no hay dónde usar una labor: PL-DIA-5a, al crear las tablas del día, les pone su consulta
-- (`CREATE OR REPLACE`, filtrada por `app.empresa_id`).
CREATE FUNCTION planilla.forma_de_labor_en_uso(forma uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$ SELECT false $$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.forma_de_labor_en_uso(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.forma_de_labor_en_uso(uuid) TO arrancar_app;--> statement-breakpoint

CREATE FUNCTION planilla.precio_de_labor_en_uso(precio uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$ SELECT false $$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.precio_de_labor_en_uso(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.precio_de_labor_en_uso(uuid) TO arrancar_app;--> statement-breakpoint

-- El último día trabajado con precio de esa forma en la finca (sin finca: en las que usan el general).
CREATE FUNCTION planilla.ultimo_dia_con_precio(forma uuid, localidad uuid)
RETURNS date
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$ SELECT NULL::date $$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.ultimo_dia_con_precio(uuid, uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.ultimo_dia_con_precio(uuid, uuid) TO arrancar_app;--> statement-breakpoint

-- Lo que cambia cómo se pagó no se reescribe en una forma ya usada (§5.2).
CREATE FUNCTION planilla.proteger_forma_de_labor()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
BEGIN
  IF (NEW.forma, NEW.unidad, NEW.usa_jornal_de_la_persona, NEW.se_suma_al_dia, NEW.m2_por_unidad)
       IS DISTINCT FROM (OLD.forma, OLD.unidad, OLD.usa_jornal_de_la_persona, OLD.se_suma_al_dia, OLD.m2_por_unidad)
     AND planilla.forma_de_labor_en_uso(OLD.id) THEN
    RAISE EXCEPTION USING ERRCODE = 'AR010', MESSAGE = 'forma_de_labor_en_uso';
  END IF;
  RETURN NEW;
END $$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.proteger_forma_de_labor() FROM PUBLIC;--> statement-breakpoint
CREATE TRIGGER proteger_forma_de_labor BEFORE UPDATE ON planilla.formas_de_labor
  FOR EACH ROW EXECUTE FUNCTION planilla.proteger_forma_de_labor();--> statement-breakpoint

-- Las labores y sus precios, a quien ya podía cambiar conceptos **y** ve montos, en el mismo rol o los dos directos:
-- no se arma el par juntando dos roles (§12.3).
INSERT INTO core.rol_permisos (rol_id, permiso)
SELECT base.rol_id, nuevo.permiso
  FROM (SELECT rol_id FROM core.rol_permisos
         WHERE permiso IN ('planilla.conceptos.editar', 'planilla.montos.ver')
         GROUP BY rol_id HAVING count(DISTINCT permiso) = 2) base
 CROSS JOIN (VALUES
   ('planilla.labores.ver'), ('planilla.labores.crear'), ('planilla.labores.editar'), ('planilla.labores.eliminar'),
   ('planilla.precios-de-labor.ver'), ('planilla.precios-de-labor.crear'), ('planilla.precios-de-labor.anular')
 ) AS nuevo(permiso)
ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO core.usuario_permisos (usuario_id, cuenta_id, permiso)
SELECT base.usuario_id, base.cuenta_id, nuevo.permiso
  FROM (SELECT usuario_id, cuenta_id FROM core.usuario_permisos
         WHERE permiso IN ('planilla.conceptos.editar', 'planilla.montos.ver')
         GROUP BY usuario_id, cuenta_id HAVING count(DISTINCT permiso) = 2) base
 CROSS JOIN (VALUES
   ('planilla.labores.ver'), ('planilla.labores.crear'), ('planilla.labores.editar'), ('planilla.labores.eliminar'),
   ('planilla.precios-de-labor.ver'), ('planilla.precios-de-labor.crear'), ('planilla.precios-de-labor.anular')
 ) AS nuevo(permiso)
ON CONFLICT DO NOTHING;--> statement-breakpoint

INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES
  ('planilla.labores', 'La forma de pago de cada labor explica cómo se pagó el trabajo, mientras exista la empresa'),
  ('planilla.precios-de-labor', 'Los precios de las labores y sus rebajas prueban lo que se pactó pagar, mientras exista la empresa')
ON CONFLICT DO NOTHING;
