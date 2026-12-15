-- CU-6e-P3 en cadena (respuesta del 2026-12-14: «si el ciclo nuevo a su vez se dividió, se sigue la cadena con las mismas reglas»).
-- Hasta la 0028 el ciclo nuevo abierto que está detrás de un ciclo cerrado (X abierto, Y cerrado, Z abierto, o X y Y cerrados y Z
-- abierto) no recibía nada: su parte se quedaba en variación. Ahora, cuando un ciclo nuevo está cerrado, su parte se sigue
-- hacia las divisiones de ese ciclo sin ajuste propio (no tiene auxiliar que cambiar) y el primer ciclo abierto de la cadena la
-- recibe con `desde_variacion`, como en la 0028: la misma regla para dos hechos iguales.
-- Reemplaza `repartir_recalculo_con_origen_cerrado` (un rubro) por `repartir_desde_variacion` (varios rubros, para seguir
-- también el ajuste `a_variacion` de `repartir_en_divisiones`, que puede mover un centavo en otro rubro) y la sigue llamando
-- `registrar_recalculo_de_insumo`.

-- Reparte entre las divisiones de un ciclo cerrado (que ya llevó el hecho a variación) lo que cada una recibe: una fila `+monto`
-- por rubro en el auxiliar del ciclo nuevo si está abierto; si está cerrado, sigue con sus divisiones. Interna.
CREATE FUNCTION cultivos.repartir_desde_variacion(ciclo uuid, hecho date, fecha_del_recalculo date, recalculo uuid, rubros uuid[], centavos bigint[], anterior uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  la_empresa uuid := nullif(current_setting('app.empresa_id', true), '')::uuid;
  la_division cultivos.divisiones_de_ciclo%ROWTYPE;
  el_estado text;
  lo_que_queda bigint[] := centavos;
  las_partes bigint[];
  la_fecha date;
  el_ajuste uuid;
  el_renglon record;
BEGIN
  FOR la_division IN
    SELECT d.* FROM cultivos.divisiones_de_ciclo d
     WHERE d.ciclo_de_origen_id = ciclo AND d.empresa_id = la_empresa AND d.estado = 'vigente'
       AND d.politica_de_costo_tardio = 'repartir' AND d.fecha >= hecho
     ORDER BY d.fecha, d.creado_en, d.id FOR UPDATE
  LOOP
    las_partes := ARRAY(SELECT round(lo_que_queda[n] * la_division.area_trasladada_m_2 / la_division.area_del_origen_m_2)::bigint
                          FROM generate_series(1, cardinality(centavos)) AS n ORDER BY n);
    lo_que_queda := ARRAY(SELECT lo_que_queda[n] - las_partes[n] FROM generate_series(1, cardinality(centavos)) AS n ORDER BY n);
    IF NOT EXISTS (SELECT 1 FROM unnest(las_partes) AS p WHERE p <> 0) THEN CONTINUE; END IF;
    la_fecha := greatest(fecha_del_recalculo, la_division.fecha);
    SELECT c.estado INTO el_estado FROM cultivos.ciclos c WHERE c.id = la_division.ciclo_nuevo_id AND c.empresa_id = la_empresa;
    IF el_estado NOT IN ('planificado', 'en_curso') THEN
      PERFORM cultivos.repartir_desde_variacion(la_division.ciclo_nuevo_id, hecho, la_fecha, recalculo, rubros, las_partes, anterior);
      CONTINUE;
    END IF;
    INSERT INTO cultivos.ajustes_de_division
      (empresa_id, localidad_id, division_id, recalculo_id, ajuste_anterior_id, fecha, fecha_del_hecho, tratamiento, monto)
    VALUES (la_empresa, la_division.localidad_id, la_division.id, recalculo, anterior, la_fecha, hecho, 'desde_variacion',
            (SELECT sum(p) FROM unnest(las_partes) AS p) / 100)
    RETURNING id INTO el_ajuste;
    FOR el_renglon IN
      WITH nuevos AS (
        INSERT INTO cultivos.renglones_de_ajuste_de_division (empresa_id, localidad_id, ajuste_id, rubro_id, monto)
        SELECT la_empresa, la_division.localidad_id, el_ajuste, u.rubro, u.parte::numeric / 100
          FROM unnest(rubros, las_partes) AS u(rubro, parte) WHERE u.parte <> 0
        RETURNING id, rubro_id, monto)
      SELECT * FROM nuevos
    LOOP
      INSERT INTO cultivos.costos_del_ciclo
        (empresa_id, ciclo_id, localidad_id, fecha, fecha_del_hecho, rubro_id, origen, origen_id, monto, es_reversa)
      VALUES (la_empresa, la_division.ciclo_nuevo_id, la_division.localidad_id, la_fecha, hecho, el_renglon.rubro_id,
              'traslado_entre_ciclos', el_renglon.id, el_renglon.monto, false);
    END LOOP;
    PERFORM cultivos.repartir_en_divisiones(la_division.ciclo_nuevo_id, hecho, la_fecha, NULL, recalculo, el_ajuste);
  END LOOP;
END
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.repartir_desde_variacion(uuid, date, date, uuid, uuid[], bigint[], uuid) FROM PUBLIC;--> statement-breakpoint

-- Igual que la de la 0028, con una diferencia: si la división mandó su ajuste a variación (el ciclo nuevo ya estaba cerrado),
-- sigue con las divisiones de ese ciclo nuevo (`repartir_desde_variacion`) con el recálculo que causó el hecho.
CREATE OR REPLACE FUNCTION cultivos.repartir_en_divisiones(ciclo uuid, hecho date, fecha_causante date, raiz uuid, recalculo uuid, anterior uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  la_empresa uuid := nullif(current_setting('app.empresa_id', true), '')::uuid;
  la_division cultivos.divisiones_de_ciclo%ROWTYPE;
  el_origen_de_la_raiz text;
  el_estado text;
  el_tratamiento text;
  los_rubros uuid[];
  las_diferencias numeric[];
  el_ajuste uuid;
  la_fecha date;
  el_renglon record;
BEGIN
  el_origen_de_la_raiz := coalesce((SELECT c.origen FROM cultivos.costos_del_ciclo c WHERE c.id = raiz), 'recalculo_de_insumos');
  FOR la_division IN
    SELECT d.* FROM cultivos.divisiones_de_ciclo d
     WHERE d.ciclo_de_origen_id = ciclo AND d.empresa_id = la_empresa AND d.estado = 'vigente'
       AND d.politica_de_costo_tardio = 'repartir' AND d.fecha >= hecho
     ORDER BY d.fecha, d.creado_en, d.id FOR UPDATE
  LOOP
    SELECT c.estado INTO el_estado FROM cultivos.ciclos c WHERE c.id = la_division.ciclo_nuevo_id AND c.empresa_id = la_empresa;
    IF el_estado IN ('planificado', 'en_curso') THEN el_tratamiento := 'al_ciclo';
    ELSIF el_origen_de_la_raiz = 'recalculo_de_insumos' THEN el_tratamiento := 'a_variacion';
    ELSE RAISE EXCEPTION 'El ciclo que salió de este ya está cerrado: la corrección va con fecha posterior a la división.' USING ERRCODE = 'P0001';
    END IF;
    SELECT d.rubros, d.diferencias INTO los_rubros, las_diferencias FROM cultivos.diferencias_de_la_division(la_division) d;
    IF los_rubros IS NULL THEN CONTINUE; END IF;
    la_fecha := greatest(fecha_causante, la_division.fecha);
    INSERT INTO cultivos.ajustes_de_division
      (empresa_id, localidad_id, division_id, fila_causante_id, recalculo_id, ajuste_anterior_id, fecha, fecha_del_hecho, tratamiento, monto)
    VALUES (la_empresa, la_division.localidad_id, la_division.id, raiz, recalculo, anterior, la_fecha, hecho, el_tratamiento,
            (SELECT sum(x) FROM unnest(las_diferencias) AS x) / 100)
    RETURNING id INTO el_ajuste;
    FOR el_renglon IN
      WITH nuevos AS (
        INSERT INTO cultivos.renglones_de_ajuste_de_division (empresa_id, localidad_id, ajuste_id, rubro_id, monto)
        SELECT la_empresa, la_division.localidad_id, el_ajuste, u.rubro, u.diferencia / 100
          FROM unnest(los_rubros, las_diferencias) AS u(rubro, diferencia)
        RETURNING id, rubro_id, monto)
      SELECT * FROM nuevos
    LOOP
      INSERT INTO cultivos.costos_del_ciclo
        (empresa_id, ciclo_id, localidad_id, fecha, fecha_del_hecho, rubro_id, origen, origen_id, monto, es_reversa)
      VALUES (la_empresa, ciclo, la_division.localidad_id, la_fecha, hecho, el_renglon.rubro_id,
              'traslado_entre_ciclos', el_renglon.id, - el_renglon.monto, false);
      IF el_tratamiento = 'al_ciclo' THEN
        INSERT INTO cultivos.costos_del_ciclo
          (empresa_id, ciclo_id, localidad_id, fecha, fecha_del_hecho, rubro_id, origen, origen_id, monto, es_reversa)
        VALUES (la_empresa, la_division.ciclo_nuevo_id, la_division.localidad_id, la_fecha, hecho, el_renglon.rubro_id,
                'traslado_entre_ciclos', el_renglon.id, el_renglon.monto, false);
      END IF;
    END LOOP;
    IF el_tratamiento = 'al_ciclo' THEN
      PERFORM cultivos.repartir_en_divisiones(la_division.ciclo_nuevo_id, hecho, la_fecha, raiz, recalculo, el_ajuste);
    ELSE
      PERFORM cultivos.repartir_desde_variacion(la_division.ciclo_nuevo_id, hecho, la_fecha,
        coalesce(recalculo, (SELECT c.origen_id FROM cultivos.costos_del_ciclo c WHERE c.id = raiz)), los_rubros, las_diferencias::bigint[], el_ajuste);
    END IF;
  END LOOP;
END
$$;--> statement-breakpoint

-- Igual que la de la 0028, con el reparto nuevo.
CREATE OR REPLACE FUNCTION cultivos.registrar_recalculo_de_insumo(
  aplicacion uuid, movimiento uuid, evento uuid, fecha_del_recalculo date, diferencia_del_costo numeric)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  la_empresa uuid := nullif(current_setting('app.empresa_id', true), '')::uuid;
  la_aplicacion cultivos.aplicaciones%ROWTYPE;
  el_estado text;
  el_tratamiento text;
  el_recalculo uuid;
  el_costo uuid;
BEGIN
  IF diferencia_del_costo = 0 THEN RETURN 'no_encontrado'; END IF;
  SELECT a.* INTO la_aplicacion FROM cultivos.aplicaciones a
   WHERE a.id = aplicacion AND a.empresa_id = la_empresa AND a.estado = 'vigente' FOR UPDATE;
  IF NOT FOUND OR NOT EXISTS (
       SELECT 1 FROM cultivos.renglones_de_aplicacion r
        WHERE r.aplicacion_id = aplicacion AND r.movimiento_id = movimiento AND r.empresa_id = la_empresa)
  THEN RETURN 'no_encontrado'; END IF;
  SELECT c.estado INTO el_estado FROM cultivos.ciclos c
   WHERE c.id = la_aplicacion.ciclo_id AND c.empresa_id = la_empresa FOR UPDATE;
  IF EXISTS (SELECT 1 FROM cultivos.recalculos_de_insumos x
              WHERE x.movimiento_id = movimiento AND x.evento_id = evento AND x.empresa_id = la_empresa)
  THEN RETURN 'repetido'; END IF;
  el_tratamiento := CASE WHEN el_estado IN ('planificado', 'en_curso') THEN 'al_ciclo' ELSE 'a_variacion' END;
  INSERT INTO cultivos.recalculos_de_insumos
    (empresa_id, aplicacion_id, localidad_id, movimiento_id, evento_id, fecha, diferencia, tratamiento, articulo_id)
  SELECT la_empresa, aplicacion, la_aplicacion.localidad_id, movimiento, evento, fecha_del_recalculo,
         diferencia_del_costo, el_tratamiento, r.articulo_id
    FROM cultivos.renglones_de_aplicacion r
   WHERE r.aplicacion_id = aplicacion AND r.movimiento_id = movimiento AND r.empresa_id = la_empresa
  RETURNING id INTO el_recalculo;
  IF el_tratamiento = 'al_ciclo' THEN
    INSERT INTO cultivos.costos_del_ciclo
      (empresa_id, ciclo_id, localidad_id, fecha, fecha_del_hecho, rubro_id, origen, origen_id, monto, es_reversa, parcela_id)
    VALUES (la_empresa, la_aplicacion.ciclo_id, la_aplicacion.localidad_id, fecha_del_recalculo, LEAST(la_aplicacion.fecha, fecha_del_recalculo), la_aplicacion.rubro_id,
            'recalculo_de_insumos', el_recalculo, diferencia_del_costo, false, la_aplicacion.parcela_id)
    RETURNING id INTO el_costo;
    PERFORM cultivos.repartir_costo_tardio(el_costo);
  ELSE
    PERFORM cultivos.repartir_desde_variacion(la_aplicacion.ciclo_id, LEAST(la_aplicacion.fecha, fecha_del_recalculo),
      fecha_del_recalculo, el_recalculo, ARRAY[la_aplicacion.rubro_id], ARRAY[round(diferencia_del_costo * 100)::bigint], NULL);
  END IF;
  UPDATE cultivos.renglones_de_aplicacion r SET costo = r.costo + diferencia_del_costo, actualizado_en = now(), actualizado_por = nullif(current_setting('app.usuario_id', true), '')::uuid
   WHERE r.aplicacion_id = aplicacion AND r.movimiento_id = movimiento AND r.empresa_id = la_empresa;
  UPDATE cultivos.aplicaciones a SET costo_total = a.costo_total + diferencia_del_costo, actualizado_en = now(), actualizado_por = nullif(current_setting('app.usuario_id', true), '')::uuid
   WHERE a.id = aplicacion AND a.empresa_id = la_empresa;
  RETURN el_tratamiento;
END
$$;--> statement-breakpoint

DROP FUNCTION cultivos.repartir_recalculo_con_origen_cerrado(uuid, date, date, uuid, uuid, bigint);
