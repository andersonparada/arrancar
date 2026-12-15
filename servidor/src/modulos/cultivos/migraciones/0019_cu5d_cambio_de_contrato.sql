-- CU-5d: las rentas en especie vigentes de un contrato, para el aviso `parcelas.contrato_por_cambiar`.
--
-- Quien anula, termina o edita el contrato en Parcelas puede no ver la localidad ni el ciclo donde se devengó la renta,
-- así que no consulta `cultivos.asignaciones` con su RLS: llama a esta función, acotada a `app.empresa_id`. Devuelve el
-- mes, la cantidad y las parcelas del ciclo (ningún monto, nombre de ciclo ni localidad). Corre como el dueño, con
-- `search_path` vacío, y solo `arrancar_app` puede ejecutarla.
CREATE OR REPLACE FUNCTION cultivos.rentas_vigentes_de_contrato(contrato uuid)
RETURNS TABLE (mes date, cantidad numeric, ciclo_id uuid, parcela_ids uuid[])
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT a.mes, a.cantidad, a.ciclo_id,
         coalesce((SELECT array_agg(p.parcela_id) FROM cultivos.parcelas_de_ciclos p
                    WHERE p.ciclo_id = a.ciclo_id AND p.empresa_id = a.empresa_id), '{}')
    FROM cultivos.asignaciones a
   WHERE a.contrato_id = contrato AND a.origen = 'renta_en_especie' AND a.estado = 'vigente'
     AND a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.rentas_vigentes_de_contrato(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cultivos.rentas_vigentes_de_contrato(uuid) TO arrancar_app;
