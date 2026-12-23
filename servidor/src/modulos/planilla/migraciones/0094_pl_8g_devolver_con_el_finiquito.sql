-- PL-8g (§37.31, 4): de qué descuentos se puede devolver un reintegro «con el finiquito». Es la única condición: decide qué
-- acepta el servidor y qué opción recibe la pantalla. La persona no tiene relación abierta, o el descuento entra en una
-- relación terminada que aún no tiene finiquito aprobado (también si ya la recontrataron). Con el finiquito apagado
-- (`liquida_aqui`), la recontratada sigue la regla de quien trabaja. Responde solo ids de la empresa de la transacción.
CREATE FUNCTION planilla.descuentos_que_se_devuelven_con_el_finiquito(descuentos uuid[], liquida_aqui boolean)
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT d.id FROM planilla.descuentos_programados d
   WHERE d.id = ANY(descuentos)
     AND d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND EXISTS (
       SELECT 1 FROM planilla.relaciones_laborales r
        WHERE r.empresa_id = d.empresa_id AND r.trabajador_id = d.trabajador_id AND r.fecha_de_fin IS NOT NULL
          AND (
            NOT EXISTS (
              SELECT 1 FROM planilla.relaciones_laborales abierta
               WHERE abierta.empresa_id = d.empresa_id AND abierta.trabajador_id = d.trabajador_id
                 AND abierta.fecha_de_fin IS NULL)
            OR (liquida_aqui
                AND planilla.entra_al_finiquito(d.id, r.fecha_de_fin, r.fecha_de_fin)
                AND NOT EXISTS (
                  SELECT 1 FROM planilla.recibos rc
                    JOIN planilla.planillas p ON p.id = rc.planilla_id
                   WHERE rc.relacion_id = r.id AND rc.vigente AND p.tipo = 'finiquito'
                     AND p.estado IN ('aprobada', 'pagada')))));
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.descuentos_que_se_devuelven_con_el_finiquito(uuid[], boolean) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.descuentos_que_se_devuelven_con_el_finiquito(uuid[], boolean) TO arrancar_app;
