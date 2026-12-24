-- PL-DIA-8a (`diseno-dia-de-la-cuadrilla.md` §10.2): lo que una labor anotada en «El día de la cuadrilla» puede cambiar.
-- `labores` y `aplicaciones` solo admiten su anulación; lo demás pasa por estas dos funciones, limitadas a la empresa, a la
-- localidad que el usuario ve y a las labores de origen `planilla`.

-- Borrar en Planilla una labor que nadie usó deja el tipo de labor sin enlace (solo esa columna).
ALTER TABLE "cultivos"."tipos_de_labor" DROP CONSTRAINT "tipos_de_labor_labor_de_planilla_fk";--> statement-breakpoint
ALTER TABLE "cultivos"."tipos_de_labor" ADD CONSTRAINT "tipos_de_labor_labor_de_planilla_fk" FOREIGN KEY ("labor_de_planilla_id","empresa_id") REFERENCES "planilla"."labores"("id","empresa_id") ON DELETE SET NULL ("labor_de_planilla_id");--> statement-breakpoint

-- Los jornales y las unidades de la labor salen de sus renglones vigentes: la suma exacta de las partes, redondeada una vez.
CREATE FUNCTION cultivos.recalcular_gente_de_labor(labor uuid)
RETURNS void
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
  UPDATE cultivos.labores l
     SET jornales = s.jornales, unidades = s.unidades, actualizado_en = now(),
         actualizado_por = nullif(current_setting('app.usuario_id', true), '')::uuid
    FROM (SELECT round(coalesce(sum(t.parte), 0), 2) AS jornales, sum(t.unidades) AS unidades
            FROM cultivos.trabajadores_de_labor t
           WHERE t.labor_id = labor AND t.vigente
             AND t.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid) s
   WHERE l.id = labor AND l.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND l.origen_de_jornales = 'planilla' AND l.estado = 'vigente' AND cultivos.ve_la_localidad(l.localidad_id)
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.recalcular_gente_de_labor(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cultivos.recalcular_gente_de_labor(uuid) TO arrancar_app;--> statement-breakpoint

-- Al reemplazar una labor por otra de la misma siembra, sus aplicaciones vigentes la siguen.
CREATE FUNCTION cultivos.pasar_aplicaciones_de_labor(anterior uuid, nueva uuid)
RETURNS void
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
  UPDATE cultivos.aplicaciones a
     SET labor_id = n.id, actualizado_en = now(),
         actualizado_por = nullif(current_setting('app.usuario_id', true), '')::uuid
    FROM cultivos.labores v, cultivos.labores n
   WHERE v.id = anterior AND n.id = nueva
     AND v.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid AND n.empresa_id = v.empresa_id
     AND v.origen_de_jornales = 'planilla' AND n.origen_de_jornales = 'planilla'
     AND v.estado = 'anulada' AND n.estado = 'vigente'
     AND v.ciclo_id = n.ciclo_id AND cultivos.ve_la_localidad(n.localidad_id)
     AND a.labor_id = v.id AND a.empresa_id = v.empresa_id AND a.estado = 'vigente'
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.pasar_aplicaciones_de_labor(uuid, uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cultivos.pasar_aplicaciones_de_labor(uuid, uuid) TO arrancar_app;
