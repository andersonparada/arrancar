-- CU-6f: reabrir un mes de Activos fijos con cargos vigentes de Cultivos (`diseno-cultivos.md` §22.4).
--
-- Quien reabre el mes en Activos fijos puede no ver la localidad ni el ciclo de los cargos, así que Cultivos no consulta
-- `cultivos.cargos_por_depreciacion` con su RLS: llama a esta función, acotada a `app.empresa_id`. Devuelve los cargos
-- vigentes del mes con lo necesario para el mensaje y para saber si se pueden anular (ciclo cerrado, bolsa repartida).
-- Corre como el dueño, con `search_path` vacío, y solo `arrancar_app` puede ejecutarla.
CREATE OR REPLACE FUNCTION cultivos.cargos_vigentes_del_mes(mes_pedido date)
RETURNS TABLE (
  cargo_id uuid, activo_codigo text, activo_descripcion text, localidad_id uuid, localidad_nombre text,
  ciclo_id uuid, ciclo_codigo text, ciclo_estado text, ciclo_fecha_de_cierre date, monto numeric, reparto_mes date
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT c.id, a.codigo, a.descripcion, c.localidad_id, l.nombre,
         c.ciclo_id, y.codigo, y.estado, y.fecha_de_cierre, c.monto,
         CASE WHEN c.ciclo_id IS NULL THEN
           (SELECT min(r.mes) FROM cultivos.repartos r
             WHERE r.empresa_id = c.empresa_id AND r.localidad_id = c.localidad_id AND r.estado = 'vigente'
               AND r.mes >= date_trunc('month', c.fecha)::date)
         END
    FROM cultivos.cargos_por_depreciacion c
    JOIN activos_fijos.activos a ON a.id = c.activo_fijo_id AND a.empresa_id = c.empresa_id
    JOIN empresas.localidades l ON l.id = c.localidad_id AND l.empresa_id = c.empresa_id
    LEFT JOIN cultivos.ciclos y ON y.id = c.ciclo_id AND y.empresa_id = c.empresa_id
   WHERE c.mes = mes_pedido AND c.estado = 'vigente'
     AND c.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
   ORDER BY a.codigo, l.nombre, y.codigo
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.cargos_vigentes_del_mes(date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cultivos.cargos_vigentes_del_mes(date) TO arrancar_app;--> statement-breakpoint

-- Cambiar `cultivos.depreciacion.al_reabrir_activos_fijos` decide si se anulan cargos de depreciación: su auditoría no
-- se depura mientras exista la empresa.
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES
  ('cultivos.configuracion', 'Qué pasa con los cargos por depreciación cuando Activos fijos reabre un mes: afecta el costo de los ciclos (Código Tributario arts. 47 y 112)')
ON CONFLICT DO NOTHING;
