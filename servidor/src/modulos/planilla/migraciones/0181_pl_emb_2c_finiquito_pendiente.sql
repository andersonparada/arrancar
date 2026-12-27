-- PL-EMB-2c (§43.19): lo retenido de un embargo a quien ya no trabaja se le paga aparte (Bancos o efectivo), salvo que tenga
-- un finiquito pendiente que lo lleve. Antes la función decía que sí para toda persona sin relación abierta, aunque su
-- finiquito ya estuviera aprobado o la empresa no liquidara aquí, y no había cómo pagarle. Para los embargos de quien ya no
-- trabaja solo cuenta su última relación. Para lo demás, nada cambia. Conserva permisos y dueño (CREATE OR REPLACE).
CREATE OR REPLACE FUNCTION planilla.descuentos_que_se_devuelven_con_el_finiquito(descuentos uuid[], liquida_aqui boolean)
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT d.id FROM planilla.descuentos_programados d
   WHERE d.id = ANY(descuentos)
     AND d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND EXISTS (
       SELECT 1 FROM planilla.relaciones_laborales r
         CROSS JOIN LATERAL (
           SELECT
             EXISTS (
               SELECT 1 FROM planilla.relaciones_laborales abierta
                WHERE abierta.empresa_id = d.empresa_id AND abierta.trabajador_id = d.trabajador_id
                  AND abierta.fecha_de_fin IS NULL) AS trabaja,
             EXISTS (
               SELECT 1 FROM planilla.relaciones_laborales posterior
                WHERE posterior.empresa_id = d.empresa_id AND posterior.trabajador_id = d.trabajador_id
                  AND posterior.fecha_de_fin > r.fecha_de_fin) AS hay_otra_despues,
             EXISTS (
               SELECT 1 FROM planilla.recibos rc
                 JOIN planilla.planillas p ON p.id = rc.planilla_id
                WHERE rc.relacion_id = r.id AND rc.vigente AND p.tipo = 'finiquito'
                  AND p.estado IN ('aprobada', 'pagada')) AS liquidada) s
        WHERE r.empresa_id = d.empresa_id AND r.trabajador_id = d.trabajador_id AND r.fecha_de_fin IS NOT NULL
          AND (
            (NOT s.trabaja
             AND (d.clase NOT IN ('embargo_alimentos', 'embargo_comun')
                  OR (liquida_aqui AND NOT s.liquidada AND NOT s.hay_otra_despues)))
            OR (s.trabaja AND liquida_aqui AND NOT s.liquidada
                AND planilla.entra_al_finiquito(d.id, r.fecha_de_fin, r.fecha_de_fin))));
$$;
