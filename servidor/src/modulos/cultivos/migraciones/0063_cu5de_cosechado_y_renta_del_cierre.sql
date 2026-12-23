-- Los renglones de todas las cosechas vigentes de un ciclo, sumados por artículo, día y papel: de aquí sale lo que el
-- ciclo cosechó para la renta (`diseno-cultivos.md`, CU-5de, respuesta del 2026-12-23). No depende del catálogo del
-- cultivo, de cómo se valuó la cosecha, de si se recibió tras el cierre ni de las bodegas que ve quien cierra. A
-- diferencia de `renglones_para_cierre`, no es para liquidar costos. Solo de la empresa activa.
CREATE FUNCTION cultivos.renglones_cosechados_del_ciclo(ciclo uuid)
RETURNS TABLE (articulo_id uuid, fecha date, papel text, cantidad numeric)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT r.articulo_id, c.fecha, r.papel, sum(r.cantidad)
    FROM cultivos.cosechas c
    JOIN cultivos.renglones_de_cosecha r ON r.cosecha_id = c.id AND r.empresa_id = c.empresa_id
   WHERE c.ciclo_id = ciclo AND c.estado = 'vigente'
     AND c.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
   GROUP BY r.articulo_id, c.fecha, r.papel
   ORDER BY r.articulo_id, c.fecha, r.papel
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.renglones_cosechados_del_ciclo(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cultivos.renglones_cosechados_del_ciclo(uuid) TO arrancar_app;--> statement-breakpoint
-- La renta que devengó el cierre de un ciclo (ajuste positivo de un cierre vigente) también protege el contrato: su
-- unidad es la unidad base de su artículo. Como cambia lo que devuelve, la función se borra y se crea de nuevo, con los
-- mismos permisos.
DROP FUNCTION cultivos.rentas_vigentes_de_contrato(uuid);--> statement-breakpoint
CREATE FUNCTION cultivos.rentas_vigentes_de_contrato(contrato uuid)
RETURNS TABLE (
  mes date, cantidad numeric, ciclo_id uuid, parcela_ids uuid[], unidad text, unidad_id uuid, unidad_base_id uuid,
  del_cierre boolean
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  WITH rentas AS (
    SELECT a.mes, a.cantidad, a.ciclo_id, a.empresa_id, a.articulo_id, a.unidad, a.unidad_id, false AS del_cierre
      FROM cultivos.asignaciones a
     WHERE a.contrato_id = contrato AND a.origen = 'renta_en_especie' AND a.estado = 'vigente'
    UNION ALL
    SELECT date_trunc('month', c.fecha)::date, j.cantidad, j.ciclo_id, j.empresa_id, j.articulo_id,
           btrim(u.nombre), u.id, true
      FROM cultivos.ajustes_de_renta_al_cerrar j
      JOIN cultivos.cierres_de_ciclo c ON c.id = j.cierre_id AND c.empresa_id = j.empresa_id
      JOIN inventarios.articulos t ON t.id = j.articulo_id AND t.empresa_id = j.empresa_id
      JOIN inventarios.unidades u ON u.id = t.unidad_base_id AND u.empresa_id = t.empresa_id
     WHERE j.contrato_id = contrato AND j.cantidad > 0 AND c.estado = 'vigente'
  )
  SELECT r.mes, r.cantidad, r.ciclo_id,
         coalesce((SELECT array_agg(p.parcela_id) FROM cultivos.parcelas_de_ciclos p
                    WHERE p.ciclo_id = r.ciclo_id AND p.empresa_id = r.empresa_id), '{}'),
         r.unidad, r.unidad_id, t.unidad_base_id, r.del_cierre
    FROM rentas r
    JOIN inventarios.articulos t ON t.id = r.articulo_id AND t.empresa_id = r.empresa_id
   WHERE r.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.rentas_vigentes_de_contrato(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cultivos.rentas_vigentes_de_contrato(uuid) TO arrancar_app;
