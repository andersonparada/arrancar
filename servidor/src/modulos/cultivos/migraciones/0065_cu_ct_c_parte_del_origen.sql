-- CU-CT-c (`diseno-cultivos.md`, «CU-CT-c: diseño de datos», §5.3): al reabrir un ciclo que salió de una división cuyo
-- origen sigue cerrado, su parte de lo que llegó al origen vuelve de variación. Queda como lo ya recibido: reabrir después
-- el origen no se la da otra vez.

-- Los recálculos que siguen en variación sobre un ciclo cerrado y los que salió de él: los propios sin devolver y los de los
-- `a_variacion` sin compensar, subiendo por la cadena mientras el origen esté cerrado. Interna.
CREATE FUNCTION cultivos.recalculos_sobre_la_cadena(ciclo uuid)
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  WITH RECURSIVE empresa AS (
    SELECT nullif(current_setting('app.empresa_id', true), '')::uuid AS id
  ), cadena AS (
    SELECT c.id FROM cultivos.ciclos c JOIN empresa e ON c.empresa_id = e.id
     WHERE c.id = ciclo AND c.estado NOT IN ('planificado', 'en_curso')
    UNION
    SELECT c.id FROM cadena h
      JOIN empresa e ON true
      JOIN cultivos.divisiones_de_ciclo d ON d.ciclo_nuevo_id = h.id AND d.empresa_id = e.id AND d.estado = 'vigente'
      JOIN cultivos.ciclos c ON c.id = d.ciclo_de_origen_id AND c.empresa_id = e.id
     WHERE c.estado NOT IN ('planificado', 'en_curso')
  )
  SELECT r.id
    FROM cadena h
    JOIN empresa e ON true
    JOIN cultivos.aplicaciones ap ON ap.ciclo_id = h.id AND ap.empresa_id = e.id AND ap.estado = 'vigente'
    JOIN cultivos.recalculos_de_insumos r ON r.aplicacion_id = ap.id AND r.empresa_id = e.id
   WHERE r.tratamiento = 'a_variacion'
     AND NOT EXISTS (SELECT 1 FROM cultivos.recalculos_de_insumos x WHERE x.restituye_a_id = r.id)
  UNION
  SELECT coalesce(a.recalculo_id, f.origen_id)
    FROM cadena h
    JOIN empresa e ON true
    JOIN cultivos.divisiones_de_ciclo d ON d.ciclo_nuevo_id = h.id AND d.empresa_id = e.id
    JOIN cultivos.ajustes_de_division a ON a.division_id = d.id AND a.empresa_id = e.id
    LEFT JOIN cultivos.costos_del_ciclo f ON f.id = a.fila_causante_id AND f.empresa_id = e.id
   WHERE a.tratamiento = 'a_variacion' AND a.restituye_a_id IS NULL
     AND NOT EXISTS (SELECT 1 FROM cultivos.ajustes_de_division x WHERE x.restituye_a_id = a.id)
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.recalculos_sobre_la_cadena(uuid) FROM PUBLIC;--> statement-breakpoint

-- Lo que a una división le toca de un recálculo que sigue en variación porque su ciclo de origen está cerrado; nada si ya
-- recibió algo de él o si el origen está abierto. Recursiva; bloquea divisiones. Interna.
CREATE FUNCTION cultivos.parte_de_la_division(division uuid, recalculo uuid)
RETURNS TABLE (hecho date, rubros uuid[], centavos bigint[])
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  la_empresa uuid := nullif(current_setting('app.empresa_id', true), '')::uuid;
  la_division cultivos.divisiones_de_ciclo%ROWTYPE;
  la_anterior uuid;
  el_hecho date;
  los_rubros uuid[];
  lo_que_llego bigint[];
  su_parte bigint[];
BEGIN
  SELECT d.* INTO la_division FROM cultivos.divisiones_de_ciclo d
   WHERE d.id = division AND d.empresa_id = la_empresa AND d.estado = 'vigente' AND d.politica_de_costo_tardio = 'repartir';
  IF NOT FOUND THEN RETURN; END IF;
  SELECT LEAST(ap.fecha, r.fecha) INTO el_hecho FROM cultivos.recalculos_de_insumos r
    JOIN cultivos.aplicaciones ap ON ap.id = r.aplicacion_id AND ap.empresa_id = r.empresa_id
   WHERE r.id = recalculo AND r.empresa_id = la_empresa;
  IF el_hecho IS NULL OR la_division.fecha < el_hecho THEN RETURN; END IF;
  IF EXISTS (SELECT 1 FROM cultivos.ciclos c WHERE c.id = la_division.ciclo_de_origen_id AND c.empresa_id = la_empresa
                AND c.estado IN ('planificado', 'en_curso'))
     OR EXISTS (SELECT 1 FROM cultivos.ajustes_de_division a
                  LEFT JOIN cultivos.costos_del_ciclo f ON f.id = a.fila_causante_id AND f.empresa_id = a.empresa_id
                 WHERE a.division_id = la_division.id AND a.empresa_id = la_empresa AND a.restituye_a_id IS NULL
                   AND coalesce(a.recalculo_id, f.origen_id) = recalculo)
  THEN RETURN; END IF;
  SELECT ARRAY[ap.rubro_id], ARRAY[round(r.diferencia * 100)::bigint] INTO los_rubros, lo_que_llego
    FROM cultivos.recalculos_de_insumos r
    JOIN cultivos.aplicaciones ap ON ap.id = r.aplicacion_id AND ap.empresa_id = r.empresa_id
   WHERE r.id = recalculo AND r.empresa_id = la_empresa AND ap.ciclo_id = la_division.ciclo_de_origen_id
     AND r.tratamiento = 'a_variacion'
     AND NOT EXISTS (SELECT 1 FROM cultivos.recalculos_de_insumos x WHERE x.restituye_a_id = r.id);
  IF los_rubros IS NULL THEN
    SELECT d.id INTO la_anterior FROM cultivos.divisiones_de_ciclo d
     WHERE d.ciclo_nuevo_id = la_division.ciclo_de_origen_id AND d.empresa_id = la_empresa AND d.estado = 'vigente';
    IF la_anterior IS NULL THEN RETURN; END IF;
    SELECT array_agg(g.rubro_id ORDER BY g.rubro_id), array_agg(round(g.monto * 100)::bigint ORDER BY g.rubro_id)
      INTO los_rubros, lo_que_llego
      FROM cultivos.ajustes_de_division a
      JOIN cultivos.renglones_de_ajuste_de_division g ON g.ajuste_id = a.id AND g.empresa_id = a.empresa_id
      LEFT JOIN cultivos.costos_del_ciclo f ON f.id = a.fila_causante_id AND f.empresa_id = a.empresa_id
     WHERE a.division_id = la_anterior AND a.empresa_id = la_empresa AND a.tratamiento = 'a_variacion'
       AND a.restituye_a_id IS NULL AND coalesce(a.recalculo_id, f.origen_id) = recalculo
       AND NOT EXISTS (SELECT 1 FROM cultivos.ajustes_de_division x WHERE x.restituye_a_id = a.id);
    IF los_rubros IS NULL THEN
      SELECT p.rubros, p.centavos INTO los_rubros, lo_que_llego FROM cultivos.parte_de_la_division(la_anterior, recalculo) AS p;
    END IF;
    IF los_rubros IS NULL THEN RETURN; END IF;
  END IF;
  SELECT p.partes INTO su_parte FROM cultivos.partes_por_division(la_division.ciclo_de_origen_id, el_hecho, lo_que_llego) AS p
   WHERE p.division_id = la_division.id;
  IF su_parte IS NULL OR NOT EXISTS (SELECT 1 FROM unnest(su_parte) AS n WHERE n <> 0) THEN RETURN; END IF;
  RETURN QUERY SELECT el_hecho, los_rubros, su_parte;
END
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.parte_de_la_division(uuid, uuid) FROM PUBLIC;--> statement-breakpoint

-- Igual que la de la 0064, con la clase `parte_del_origen`.
CREATE OR REPLACE FUNCTION cultivos.variacion_pendiente_del_ciclo(ciclo uuid)
RETURNS TABLE (clase text, ajuste_id uuid, recalculo_id uuid, division_id uuid, fecha date)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  la_empresa uuid := nullif(current_setting('app.empresa_id', true), '')::uuid;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM cultivos.ciclos c
                  WHERE c.id = ciclo AND c.empresa_id = la_empresa AND cultivos.ve_la_localidad(c.localidad_id))
  THEN RETURN; END IF;
  RETURN QUERY
    SELECT p.la_clase, p.el_ajuste, p.el_recalculo, p.la_division, p.la_fecha FROM (
      SELECT 'ajuste_de_division'::text AS la_clase, a.id AS el_ajuste, NULL::uuid AS el_recalculo, NULL::uuid AS la_division,
             a.fecha AS la_fecha, a.creado_en AS creado, a.id AS orden
        FROM cultivos.ajustes_de_division a
        JOIN cultivos.divisiones_de_ciclo d ON d.id = a.division_id AND d.empresa_id = a.empresa_id
       WHERE d.ciclo_nuevo_id = ciclo AND a.empresa_id = la_empresa AND a.tratamiento = 'a_variacion'
         AND a.restituye_a_id IS NULL
         AND NOT EXISTS (SELECT 1 FROM cultivos.ajustes_de_division x WHERE x.restituye_a_id = a.id)
      UNION ALL
      SELECT 'recalculo_propio', NULL, r.id, NULL, r.fecha, r.creado_en, r.id
        FROM cultivos.recalculos_de_insumos r
        JOIN cultivos.aplicaciones ap ON ap.id = r.aplicacion_id AND ap.empresa_id = r.empresa_id
       WHERE ap.ciclo_id = ciclo AND ap.estado = 'vigente' AND r.empresa_id = la_empresa AND r.tratamiento = 'a_variacion'
         AND NOT EXISTS (SELECT 1 FROM cultivos.recalculos_de_insumos x WHERE x.restituye_a_id = r.id)
      UNION ALL
      SELECT 'parte_del_origen', NULL, r.id, d.id, greatest(r.fecha, d.fecha), r.creado_en, r.id
        FROM cultivos.divisiones_de_ciclo d
        CROSS JOIN LATERAL cultivos.recalculos_sobre_la_cadena(d.ciclo_de_origen_id) AS s(id)
        JOIN cultivos.recalculos_de_insumos r ON r.id = s.id AND r.empresa_id = d.empresa_id
        CROSS JOIN LATERAL cultivos.parte_de_la_division(d.id, r.id) AS x
       WHERE d.ciclo_nuevo_id = ciclo AND d.empresa_id = la_empresa AND d.estado = 'vigente'
    ) p
    ORDER BY p.la_fecha, p.creado, p.orden;
END
$$;--> statement-breakpoint

-- Le da al ciclo (abierto) que salió de una división su parte de un recálculo del origen cerrado, y regulariza los ciclos
-- que salieron de él. El ajuste queda con el recálculo original: reabrir el origen encuentra que ya la recibió.
CREATE FUNCTION cultivos.devolver_parte_del_origen_cerrado(division uuid, recalculo uuid, fecha_de_la_devolucion date)
RETURNS TABLE (ajuste_id uuid, division_id uuid, ciclo_de_origen_id uuid, ciclo_nuevo_id uuid, localidad_id uuid, fecha date, monto numeric,
               tratamiento text, cultivo_de_origen_id uuid, clase_de_origen text, cultivo_nuevo_id uuid, clase_nueva text,
               destino_nuevo_id uuid, articulo_id uuid)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  la_empresa uuid := nullif(current_setting('app.empresa_id', true), '')::uuid;
  la_division cultivos.divisiones_de_ciclo%ROWTYPE;
  la_parte record;
  la_fecha date;
  el_ajuste uuid;
  los_creados uuid[];
BEGIN
  SELECT d.* INTO la_division FROM cultivos.divisiones_de_ciclo d
   WHERE d.id = division AND d.empresa_id = la_empresa FOR UPDATE;
  IF NOT FOUND OR NOT cultivos.ve_la_localidad(la_division.localidad_id) THEN RETURN; END IF;
  PERFORM 1 FROM cultivos.recalculos_de_insumos r WHERE r.id = recalculo AND r.empresa_id = la_empresa FOR UPDATE;
  PERFORM 1 FROM cultivos.ciclos c
   WHERE c.id = la_division.ciclo_nuevo_id AND c.empresa_id = la_empresa AND c.estado IN ('planificado', 'en_curso') FOR UPDATE;
  IF NOT FOUND THEN RETURN; END IF;
  SELECT * INTO la_parte FROM cultivos.parte_de_la_division(division, recalculo);
  IF NOT FOUND THEN RETURN; END IF;
  la_fecha := greatest(fecha_de_la_devolucion, la_division.fecha, la_parte.hecho);
  el_ajuste := cultivos.anotar_ajuste_por_variacion(la_division, NULL, recalculo, NULL, NULL, la_fecha, la_parte.hecho,
    'desde_variacion', la_parte.rubros, la_parte.centavos);
  los_creados := el_ajuste || ARRAY(SELECT x FROM cultivos.regularizar_divisiones(la_division.ciclo_nuevo_id, la_parte.hecho,
    la_fecha, recalculo, el_ajuste, la_parte.rubros, la_parte.centavos) AS x);
  RETURN QUERY SELECT * FROM cultivos.detalle_de_ajustes(los_creados);
END
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.devolver_parte_del_origen_cerrado(uuid, uuid, date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cultivos.devolver_parte_del_origen_cerrado(uuid, uuid, date) TO arrancar_app;
