-- CU-CT-b, ajuste (b) de `aplicacion_anulada` (respuesta del 2026-12-22): al reabrir un ciclo que salió de una división, lo que
-- se le había llevado a variación vuelve a él (`desde_variacion` con `restituye_a_id`) y, en cadena, la parte del ciclo
-- siguiente sale de él (`a_variacion`). Las filas que compensan un ajuste no cuentan como trasladado: por eso se
-- reemplaza `diferencias_de_la_division` (igual que la de la 0027, con `restituye_a_id is null`).

CREATE OR REPLACE FUNCTION cultivos.diferencias_de_la_division(la_division cultivos.divisiones_de_ciclo)
RETURNS TABLE (rubros uuid[], diferencias numeric[])
LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  WITH areas AS (
    SELECT round(la_division.area_trasladada_m_2 * 100) AS t, round(la_division.area_del_origen_m_2 * 100) AS o
  ), base AS (
    SELECT c.rubro_id, sum(round(c.monto * 100)) AS centavos
      FROM cultivos.costos_del_ciclo c
     WHERE c.ciclo_id = la_division.ciclo_de_origen_id AND c.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       AND c.origen IN ('saldo_inicial', 'jornales', 'insumos', 'asignacion', 'reparto', 'depreciacion', 'renta_en_especie', 'recalculo_de_insumos', 'traslado_entre_ciclos') AND c.rubro_id IS NOT NULL
       AND c.fecha_del_hecho <= la_division.fecha
       AND NOT (c.origen = 'traslado_entre_ciclos' AND (
             c.origen_id IN (SELECT r.id FROM cultivos.renglones_de_division r
                               JOIN cultivos.divisiones_de_ciclo d ON d.id = r.division_id
                              WHERE d.ciclo_de_origen_id = la_division.ciclo_de_origen_id
                                AND (d.fecha, d.creado_en, d.id) >= (la_division.fecha, la_division.creado_en, la_division.id))
          OR c.origen_id IN (SELECT ra.id FROM cultivos.renglones_de_ajuste_de_division ra
                               JOIN cultivos.ajustes_de_division a ON a.id = ra.ajuste_id
                               JOIN cultivos.divisiones_de_ciclo d ON d.id = a.division_id
                              WHERE d.ciclo_de_origen_id = la_division.ciclo_de_origen_id
                                AND (d.fecha, d.creado_en, d.id) >= (la_division.fecha, la_division.creado_en, la_division.id))))
     GROUP BY c.rubro_id
  ), acumulado AS (
    SELECT b.rubro_id, sum(b.centavos) OVER (ORDER BY b.rubro_id) AS acum FROM base b WHERE b.centavos > 0
  ), hasta AS (
    SELECT a.rubro_id, div(2 * a.acum * z.t + z.o, 2 * z.o) AS hasta_aqui FROM acumulado a CROSS JOIN areas z
  ), objetivo AS (
    SELECT h.rubro_id, h.hasta_aqui - coalesce(lag(h.hasta_aqui) OVER (ORDER BY h.rubro_id), 0) AS centavos FROM hasta h
  ), trasladado AS (
    SELECT x.rubro_id, sum(x.centavos) AS centavos FROM (
      SELECT r.rubro_id, round(r.monto * 100) AS centavos FROM cultivos.renglones_de_division r
       WHERE r.division_id = la_division.id
      UNION ALL
      SELECT ra.rubro_id, round(ra.monto * 100) FROM cultivos.renglones_de_ajuste_de_division ra
        JOIN cultivos.ajustes_de_division a ON a.id = ra.ajuste_id
       WHERE a.division_id = la_division.id AND a.restituye_a_id IS NULL
    ) x GROUP BY x.rubro_id
  ), diferencia AS (
    SELECT coalesce(o.rubro_id, t.rubro_id) AS rubro_id, coalesce(o.centavos, 0) - coalesce(t.centavos, 0) AS centavos
      FROM objetivo o FULL JOIN trasladado t ON t.rubro_id = o.rubro_id
  )
  SELECT array_agg(d.rubro_id ORDER BY d.rubro_id), array_agg(d.centavos ORDER BY d.rubro_id)
    FROM diferencia d WHERE d.centavos <> 0
$$;--> statement-breakpoint
--> statement-breakpoint
-- Anota un ajuste que compensa la variación, con sus renglones y su fila en el auxiliar: `desde_variacion` suma en el ciclo
-- nuevo de la división y `a_variacion` resta en su origen. Interna.
CREATE FUNCTION cultivos.anotar_ajuste_por_variacion(
  la_division cultivos.divisiones_de_ciclo, causante uuid, recalculo uuid, anterior uuid, compensa uuid,
  la_fecha date, el_hecho date, el_tratamiento text, rubros uuid[], centavos bigint[])
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  la_empresa uuid := nullif(current_setting('app.empresa_id', true), '')::uuid;
  el_ajuste uuid;
  el_ciclo uuid;
  el_signo int;
  el_renglon record;
BEGIN
  IF el_tratamiento = 'desde_variacion' THEN el_ciclo := la_division.ciclo_nuevo_id; el_signo := 1;
  ELSE el_ciclo := la_division.ciclo_de_origen_id; el_signo := -1;
  END IF;
  INSERT INTO cultivos.ajustes_de_division
    (empresa_id, localidad_id, division_id, fila_causante_id, recalculo_id, ajuste_anterior_id, restituye_a_id, fecha,
     fecha_del_hecho, tratamiento, monto)
  VALUES (la_empresa, la_division.localidad_id, la_division.id, causante, recalculo, anterior, compensa, la_fecha, el_hecho,
          el_tratamiento, (SELECT sum(x) FROM unnest(centavos) AS x)::numeric / 100)
  RETURNING id INTO el_ajuste;
  FOR el_renglon IN
    WITH nuevos AS (
      INSERT INTO cultivos.renglones_de_ajuste_de_division (empresa_id, localidad_id, ajuste_id, rubro_id, monto)
      SELECT la_empresa, la_division.localidad_id, el_ajuste, u.rubro, u.parte::numeric / 100
        FROM unnest(rubros, centavos) AS u(rubro, parte) WHERE u.parte <> 0
      RETURNING id, rubro_id, monto)
    SELECT * FROM nuevos
  LOOP
    INSERT INTO cultivos.costos_del_ciclo
      (empresa_id, ciclo_id, localidad_id, fecha, fecha_del_hecho, rubro_id, origen, origen_id, monto, es_reversa)
    VALUES (la_empresa, el_ciclo, la_division.localidad_id, la_fecha, el_hecho, el_renglon.rubro_id,
            'traslado_entre_ciclos', el_renglon.id, el_signo * el_renglon.monto, false);
  END LOOP;
  RETURN el_ajuste;
END
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.anotar_ajuste_por_variacion(cultivos.divisiones_de_ciclo, uuid, uuid, uuid, uuid, date, date, text, uuid[], bigint[]) FROM PUBLIC;--> statement-breakpoint

-- Devuelve un `a_variacion` al ciclo nuevo de su división (abierto y sin devolución previa) y le quita la parte que le toca
-- por ese mismo hecho a cada ciclo que salió de él: si ese ciclo ya la había recibido desde variación, por lo que recibió; si
-- no, por la proporción de áreas, y si está abierto la recibe ahora. Devuelve los ajustes creados, en orden. Interna.
CREATE FUNCTION cultivos.devolver_un_ajuste(el_original uuid, fecha_pedida date)
RETURNS SETOF uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  la_empresa uuid := nullif(current_setting('app.empresa_id', true), '')::uuid;
  original cultivos.ajustes_de_division%ROWTYPE;
  la_division cultivos.divisiones_de_ciclo%ROWTYPE;
  la_siguiente cultivos.divisiones_de_ciclo%ROWTYPE;
  recibido cultivos.ajustes_de_division%ROWTYPE;
  el_estado text;
  el_recalculo uuid;
  la_fecha date;
  el_devuelto uuid;
  el_siguiente uuid;
  los_rubros uuid[];
  lo_que_queda bigint[];
  las_partes bigint[];
  sus_rubros uuid[];
  sus_centavos bigint[];
BEGIN
  SELECT a.* INTO original FROM cultivos.ajustes_de_division a
   WHERE a.id = el_original AND a.empresa_id = la_empresa AND a.tratamiento = 'a_variacion' AND a.restituye_a_id IS NULL
     FOR UPDATE;
  IF NOT FOUND OR EXISTS (SELECT 1 FROM cultivos.ajustes_de_division x WHERE x.restituye_a_id = el_original) THEN RETURN; END IF;
  SELECT d.* INTO la_division FROM cultivos.divisiones_de_ciclo d
   WHERE d.id = original.division_id AND d.empresa_id = la_empresa;
  SELECT c.estado INTO el_estado FROM cultivos.ciclos c WHERE c.id = la_division.ciclo_nuevo_id AND c.empresa_id = la_empresa;
  IF el_estado NOT IN ('planificado', 'en_curso') THEN RETURN; END IF;
  la_fecha := greatest(fecha_pedida, la_division.fecha, original.fecha_del_hecho);
  el_recalculo := coalesce(original.recalculo_id,
    (SELECT c.origen_id FROM cultivos.costos_del_ciclo c WHERE c.id = original.fila_causante_id AND c.empresa_id = la_empresa));
  SELECT array_agg(r.rubro_id ORDER BY r.rubro_id), array_agg(round(r.monto * 100)::bigint ORDER BY r.rubro_id)
    INTO los_rubros, lo_que_queda
    FROM cultivos.renglones_de_ajuste_de_division r WHERE r.ajuste_id = original.id AND r.empresa_id = la_empresa;
  el_devuelto := cultivos.anotar_ajuste_por_variacion(la_division, original.fila_causante_id, original.recalculo_id,
    original.ajuste_anterior_id, original.id, la_fecha, original.fecha_del_hecho, 'desde_variacion', los_rubros, lo_que_queda);
  RETURN NEXT el_devuelto;
  FOR la_siguiente IN
    SELECT d.* FROM cultivos.divisiones_de_ciclo d
     WHERE d.ciclo_de_origen_id = la_division.ciclo_nuevo_id AND d.empresa_id = la_empresa AND d.estado = 'vigente'
       AND d.politica_de_costo_tardio = 'repartir' AND d.fecha >= original.fecha_del_hecho
     ORDER BY d.fecha, d.creado_en, d.id FOR UPDATE
  LOOP
    las_partes := ARRAY(SELECT round(lo_que_queda[n] * la_siguiente.area_trasladada_m_2 / la_siguiente.area_del_origen_m_2)::bigint
                          FROM generate_series(1, cardinality(los_rubros)) AS n ORDER BY n);
    lo_que_queda := ARRAY(SELECT lo_que_queda[n] - las_partes[n] FROM generate_series(1, cardinality(los_rubros)) AS n ORDER BY n);
    IF NOT EXISTS (SELECT 1 FROM unnest(las_partes) AS p WHERE p <> 0) THEN CONTINUE; END IF;
    SELECT a.* INTO recibido FROM cultivos.ajustes_de_division a
     WHERE a.division_id = la_siguiente.id AND a.empresa_id = la_empresa AND a.tratamiento = 'desde_variacion'
       AND a.restituye_a_id IS NULL AND a.recalculo_id = el_recalculo
       AND NOT EXISTS (SELECT 1 FROM cultivos.ajustes_de_division x WHERE x.restituye_a_id = a.id)
       FOR UPDATE;
    IF recibido.id IS NULL THEN
      sus_rubros := los_rubros;
      sus_centavos := las_partes;
    ELSE
      SELECT array_agg(r.rubro_id ORDER BY r.rubro_id), array_agg(round(r.monto * 100)::bigint ORDER BY r.rubro_id)
        INTO sus_rubros, sus_centavos
        FROM cultivos.renglones_de_ajuste_de_division r WHERE r.ajuste_id = recibido.id AND r.empresa_id = la_empresa;
    END IF;
    el_siguiente := cultivos.anotar_ajuste_por_variacion(la_siguiente, NULL, el_recalculo, el_devuelto, recibido.id,
      greatest(la_fecha, la_siguiente.fecha), original.fecha_del_hecho, 'a_variacion', sus_rubros, sus_centavos);
    RETURN NEXT el_siguiente;
    IF recibido.id IS NULL THEN
      RETURN QUERY SELECT x FROM cultivos.devolver_un_ajuste(el_siguiente, la_fecha) AS x;
    END IF;
  END LOOP;
END
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.devolver_un_ajuste(uuid, date) FROM PUBLIC;--> statement-breakpoint

-- Punto de entrada de la reapertura: devuelve el ajuste y responde lo creado con lo que sus eventos necesitan.
CREATE FUNCTION cultivos.devolver_ajuste_de_variacion(ajuste uuid, fecha_de_la_devolucion date)
RETURNS TABLE (ajuste_id uuid, division_id uuid, ciclo_de_origen_id uuid, ciclo_nuevo_id uuid, localidad_id uuid, fecha date, monto numeric,
               tratamiento text, cultivo_de_origen_id uuid, clase_de_origen text, cultivo_nuevo_id uuid, clase_nueva text,
               destino_nuevo_id uuid, articulo_id uuid)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  la_empresa uuid := nullif(current_setting('app.empresa_id', true), '')::uuid;
  los_creados uuid[];
BEGIN
  los_creados := ARRAY(SELECT x FROM cultivos.devolver_un_ajuste(ajuste, fecha_de_la_devolucion) AS x);
  RETURN QUERY
    SELECT a.id, a.division_id, d.ciclo_de_origen_id, d.ciclo_nuevo_id, a.localidad_id, a.fecha, a.monto,
           a.tratamiento, o.cultivo_id, o.clase, n.cultivo_id, n.clase, n.destino_id, r.articulo_id
      FROM unnest(los_creados) WITH ORDINALITY AS creados(id, orden)
      JOIN cultivos.ajustes_de_division a ON a.id = creados.id AND a.empresa_id = la_empresa
      JOIN cultivos.divisiones_de_ciclo d ON d.id = a.division_id AND d.empresa_id = a.empresa_id
      JOIN cultivos.ciclos o ON o.id = d.ciclo_de_origen_id AND o.empresa_id = d.empresa_id
      JOIN cultivos.ciclos n ON n.id = d.ciclo_nuevo_id AND n.empresa_id = d.empresa_id
      LEFT JOIN cultivos.costos_del_ciclo c ON c.id = a.fila_causante_id AND c.empresa_id = a.empresa_id
      LEFT JOIN cultivos.recalculos_de_insumos r ON r.id = coalesce(a.recalculo_id, c.origen_id) AND r.empresa_id = a.empresa_id
     ORDER BY creados.orden;
END
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.devolver_ajuste_de_variacion(uuid, date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cultivos.devolver_ajuste_de_variacion(uuid, date) TO arrancar_app;
