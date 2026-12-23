-- CU-CT-c (`diseno-cultivos.md`, «CU-CT-c: diseño de datos», §5.2): lo que vuelve de variación al reabrir un ciclo, sea por
-- una división o por un recálculo propio que llegó cerrado. Las cuentas de la división quedan en un solo lugar y el estado
-- de los ciclos nuevos se lee `for share` (los candados van de la raíz a las hojas de la cadena).

-- Lo que a cada división de un ciclo le toca de un monto, por sus áreas y en orden. Bloquea las divisiones. Interna.
CREATE FUNCTION cultivos.partes_por_division(ciclo uuid, hecho date, centavos bigint[])
RETURNS TABLE (division_id uuid, partes bigint[])
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  la_empresa uuid := nullif(current_setting('app.empresa_id', true), '')::uuid;
  la_division cultivos.divisiones_de_ciclo%ROWTYPE;
  lo_que_queda bigint[] := centavos;
BEGIN
  FOR la_division IN
    SELECT d.* FROM cultivos.divisiones_de_ciclo d
     WHERE d.ciclo_de_origen_id = ciclo AND d.empresa_id = la_empresa AND d.estado = 'vigente'
       AND d.politica_de_costo_tardio = 'repartir' AND d.fecha >= hecho
     ORDER BY d.fecha, d.creado_en, d.id FOR UPDATE
  LOOP
    division_id := la_division.id;
    partes := ARRAY(SELECT round(lo_que_queda[n] * la_division.area_trasladada_m_2 / la_division.area_del_origen_m_2)::bigint
                      FROM generate_series(1, cardinality(centavos)) AS n ORDER BY n);
    lo_que_queda := ARRAY(SELECT lo_que_queda[n] - partes[n] FROM generate_series(1, cardinality(centavos)) AS n ORDER BY n);
    RETURN NEXT;
  END LOOP;
END
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.partes_por_division(uuid, date, bigint[]) FROM PUBLIC;--> statement-breakpoint

-- Un monto que estaba en variación acaba de entrar a `ciclo`: a cada ciclo que salió de él le toca su parte. Si ya la había
-- recibido de ese recálculo, solo sale del que se reabrió; si no, va a variación por las áreas y de ahí al ciclo nuevo si
-- está abierto. Devuelve los ajustes creados, en orden. Interna.
CREATE FUNCTION cultivos.regularizar_divisiones(
  ciclo uuid, hecho date, fecha_pedida date, recalculo uuid, anterior uuid, rubros uuid[], centavos bigint[])
RETURNS SETOF uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  la_empresa uuid := nullif(current_setting('app.empresa_id', true), '')::uuid;
  la_parte record;
  la_division cultivos.divisiones_de_ciclo%ROWTYPE;
  recibido cultivos.ajustes_de_division%ROWTYPE;
  la_fecha date;
  el_siguiente uuid;
  sus_rubros uuid[];
  sus_centavos bigint[];
BEGIN
  FOR la_parte IN SELECT * FROM cultivos.partes_por_division(ciclo, hecho, centavos)
  LOOP
    SELECT d.* INTO la_division FROM cultivos.divisiones_de_ciclo d WHERE d.id = la_parte.division_id AND d.empresa_id = la_empresa;
    la_fecha := greatest(fecha_pedida, la_division.fecha, hecho);
    SELECT a.* INTO recibido FROM cultivos.ajustes_de_division a
     WHERE a.division_id = la_division.id AND a.empresa_id = la_empresa AND a.tratamiento = 'desde_variacion'
       AND a.restituye_a_id IS NULL AND a.recalculo_id = recalculo
       AND NOT EXISTS (SELECT 1 FROM cultivos.ajustes_de_division x WHERE x.restituye_a_id = a.id)
       FOR UPDATE;
    IF recibido.id IS NOT NULL THEN
      SELECT array_agg(r.rubro_id ORDER BY r.rubro_id), array_agg(round(r.monto * 100)::bigint ORDER BY r.rubro_id)
        INTO sus_rubros, sus_centavos
        FROM cultivos.renglones_de_ajuste_de_division r WHERE r.ajuste_id = recibido.id AND r.empresa_id = la_empresa;
    ELSIF EXISTS (SELECT 1 FROM unnest(la_parte.partes) AS p WHERE p <> 0) THEN
      sus_rubros := rubros;
      sus_centavos := la_parte.partes;
    ELSE CONTINUE;
    END IF;
    el_siguiente := cultivos.anotar_ajuste_por_variacion(la_division, NULL, recalculo, anterior, recibido.id, la_fecha, hecho,
      'a_variacion', sus_rubros, sus_centavos);
    RETURN NEXT el_siguiente;
    IF recibido.id IS NULL THEN
      RETURN QUERY SELECT x FROM cultivos.devolver_un_ajuste(el_siguiente, la_fecha) AS x;
    END IF;
  END LOOP;
END
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.regularizar_divisiones(uuid, date, date, uuid, uuid, uuid[], bigint[]) FROM PUBLIC;--> statement-breakpoint

-- Igual que en la 0061 hasta crear el `desde_variacion`; la cadena la sigue `regularizar_divisiones`.
CREATE OR REPLACE FUNCTION cultivos.devolver_un_ajuste(el_original uuid, fecha_pedida date)
RETURNS SETOF uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  la_empresa uuid := nullif(current_setting('app.empresa_id', true), '')::uuid;
  original cultivos.ajustes_de_division%ROWTYPE;
  la_division cultivos.divisiones_de_ciclo%ROWTYPE;
  el_estado text;
  el_recalculo uuid;
  la_fecha date;
  el_devuelto uuid;
  los_rubros uuid[];
  lo_que_queda bigint[];
BEGIN
  SELECT a.* INTO original FROM cultivos.ajustes_de_division a
   WHERE a.id = el_original AND a.empresa_id = la_empresa AND a.tratamiento = 'a_variacion' AND a.restituye_a_id IS NULL
     FOR UPDATE;
  IF NOT FOUND OR EXISTS (SELECT 1 FROM cultivos.ajustes_de_division x WHERE x.restituye_a_id = el_original) THEN RETURN; END IF;
  SELECT d.* INTO la_division FROM cultivos.divisiones_de_ciclo d
   WHERE d.id = original.division_id AND d.empresa_id = la_empresa;
  SELECT c.estado INTO el_estado FROM cultivos.ciclos c WHERE c.id = la_division.ciclo_nuevo_id AND c.empresa_id = la_empresa FOR SHARE;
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
  RETURN QUERY SELECT x FROM cultivos.regularizar_divisiones(la_division.ciclo_nuevo_id, original.fecha_del_hecho, la_fecha,
    el_recalculo, el_devuelto, los_rubros, lo_que_queda) AS x;
END
$$;--> statement-breakpoint

-- Igual que en la 0029, con las cuentas de `partes_por_division` y el estado `for share`.
CREATE OR REPLACE FUNCTION cultivos.repartir_desde_variacion(ciclo uuid, hecho date, fecha_del_recalculo date, recalculo uuid, rubros uuid[], centavos bigint[], anterior uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  la_empresa uuid := nullif(current_setting('app.empresa_id', true), '')::uuid;
  la_division cultivos.divisiones_de_ciclo%ROWTYPE;
  el_estado text;
  la_parte record;
  las_partes bigint[];
  la_fecha date;
  el_ajuste uuid;
  el_renglon record;
BEGIN
  FOR la_parte IN SELECT * FROM cultivos.partes_por_division(ciclo, hecho, centavos)
  LOOP
    SELECT d.* INTO la_division FROM cultivos.divisiones_de_ciclo d WHERE d.id = la_parte.division_id AND d.empresa_id = la_empresa;
    las_partes := la_parte.partes;
    IF NOT EXISTS (SELECT 1 FROM unnest(las_partes) AS p WHERE p <> 0) THEN CONTINUE; END IF;
    la_fecha := greatest(fecha_del_recalculo, la_division.fecha);
    SELECT c.estado INTO el_estado FROM cultivos.ciclos c WHERE c.id = la_division.ciclo_nuevo_id AND c.empresa_id = la_empresa FOR SHARE;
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

-- Igual que en la 0029, leyendo el estado del ciclo nuevo `for share`.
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
    SELECT c.estado INTO el_estado FROM cultivos.ciclos c WHERE c.id = la_division.ciclo_nuevo_id AND c.empresa_id = la_empresa FOR SHARE;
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

-- Los ajustes creados con lo que sus eventos necesitan, en el orden de la lista. Interna.
CREATE FUNCTION cultivos.detalle_de_ajustes(ajustes uuid[])
RETURNS TABLE (ajuste_id uuid, division_id uuid, ciclo_de_origen_id uuid, ciclo_nuevo_id uuid, localidad_id uuid, fecha date, monto numeric,
               tratamiento text, cultivo_de_origen_id uuid, clase_de_origen text, cultivo_nuevo_id uuid, clase_nueva text,
               destino_nuevo_id uuid, articulo_id uuid)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT a.id, a.division_id, d.ciclo_de_origen_id, d.ciclo_nuevo_id, a.localidad_id, a.fecha, a.monto,
         a.tratamiento, o.cultivo_id, o.clase, n.cultivo_id, n.clase, n.destino_id, r.articulo_id
    FROM unnest(ajustes) WITH ORDINALITY AS creados(id, orden)
    JOIN cultivos.ajustes_de_division a ON a.id = creados.id
     AND a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
    JOIN cultivos.divisiones_de_ciclo d ON d.id = a.division_id AND d.empresa_id = a.empresa_id
    JOIN cultivos.ciclos o ON o.id = d.ciclo_de_origen_id AND o.empresa_id = d.empresa_id
    JOIN cultivos.ciclos n ON n.id = d.ciclo_nuevo_id AND n.empresa_id = d.empresa_id
    LEFT JOIN cultivos.costos_del_ciclo c ON c.id = a.fila_causante_id AND c.empresa_id = a.empresa_id
    LEFT JOIN cultivos.recalculos_de_insumos r ON r.id = coalesce(a.recalculo_id, c.origen_id) AND r.empresa_id = a.empresa_id
   ORDER BY creados.orden
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.detalle_de_ajustes(uuid[]) FROM PUBLIC;--> statement-breakpoint

-- Punto de entrada de la devolución de un ajuste de división: ahora exige ver la localidad.
CREATE OR REPLACE FUNCTION cultivos.devolver_ajuste_de_variacion(ajuste uuid, fecha_de_la_devolucion date)
RETURNS TABLE (ajuste_id uuid, division_id uuid, ciclo_de_origen_id uuid, ciclo_nuevo_id uuid, localidad_id uuid, fecha date, monto numeric,
               tratamiento text, cultivo_de_origen_id uuid, clase_de_origen text, cultivo_nuevo_id uuid, clase_nueva text,
               destino_nuevo_id uuid, articulo_id uuid)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  la_empresa uuid := nullif(current_setting('app.empresa_id', true), '')::uuid;
  los_creados uuid[];
BEGIN
  IF NOT EXISTS (SELECT 1 FROM cultivos.ajustes_de_division a
                  WHERE a.id = ajuste AND a.empresa_id = la_empresa AND cultivos.ve_la_localidad(a.localidad_id))
  THEN RETURN; END IF;
  los_creados := ARRAY(SELECT x FROM cultivos.devolver_un_ajuste(ajuste, fecha_de_la_devolucion) AS x);
  RETURN QUERY SELECT * FROM cultivos.detalle_de_ajustes(los_creados);
END
$$;--> statement-breakpoint

-- Lo que un ciclo recién reabierto tiene en variación, sin montos. No es `stable`: llegará a tomar candados.
CREATE FUNCTION cultivos.variacion_pendiente_del_ciclo(ciclo uuid)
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
    ) p
    ORDER BY p.la_fecha, p.creado, p.orden;
END
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.variacion_pendiente_del_ciclo(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cultivos.variacion_pendiente_del_ciclo(uuid) TO arrancar_app;--> statement-breakpoint

-- Devuelve al ciclo (abierto) un recálculo que llegó estando cerrado y regulariza los ciclos que salieron de él. No llama
-- a `repartir_costo_tardio`: volvería a darle su parte a quien ya la recibió. Una fila por ajuste creado, o una sola sin
-- ajuste.
CREATE FUNCTION cultivos.devolver_recalculo_de_variacion(recalculo uuid, fecha_de_la_devolucion date)
RETURNS TABLE (recalculo_id uuid, ajuste_id uuid, division_id uuid, ciclo_de_origen_id uuid, ciclo_nuevo_id uuid,
               localidad_id uuid, fecha date, monto numeric, tratamiento text, cultivo_de_origen_id uuid,
               clase_de_origen text, cultivo_nuevo_id uuid, clase_nueva text, destino_nuevo_id uuid, articulo_id uuid)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  la_empresa uuid := nullif(current_setting('app.empresa_id', true), '')::uuid;
  original cultivos.recalculos_de_insumos%ROWTYPE;
  la_aplicacion cultivos.aplicaciones%ROWTYPE;
  la_fecha date;
  el_hecho date;
  el_devuelto uuid;
  los_creados uuid[];
BEGIN
  SELECT r.* INTO original FROM cultivos.recalculos_de_insumos r
   WHERE r.id = recalculo AND r.empresa_id = la_empresa AND r.tratamiento = 'a_variacion' AND r.restituye_a_id IS NULL
     FOR UPDATE;
  IF NOT FOUND OR EXISTS (SELECT 1 FROM cultivos.recalculos_de_insumos x WHERE x.restituye_a_id = recalculo) THEN RETURN; END IF;
  SELECT a.* INTO la_aplicacion FROM cultivos.aplicaciones a
   WHERE a.id = original.aplicacion_id AND a.empresa_id = la_empresa AND a.estado = 'vigente';
  IF NOT FOUND OR NOT cultivos.ve_la_localidad(la_aplicacion.localidad_id) THEN RETURN; END IF;
  PERFORM 1 FROM cultivos.ciclos c
   WHERE c.id = la_aplicacion.ciclo_id AND c.empresa_id = la_empresa AND c.estado IN ('planificado', 'en_curso') FOR UPDATE;
  IF NOT FOUND THEN RETURN; END IF;
  el_hecho := LEAST(la_aplicacion.fecha, original.fecha);
  la_fecha := greatest(fecha_de_la_devolucion, el_hecho);
  INSERT INTO cultivos.recalculos_de_insumos
    (empresa_id, aplicacion_id, localidad_id, movimiento_id, documento_de_costo_id, restituye_a_id, fecha, diferencia,
     tratamiento, articulo_id)
  VALUES (la_empresa, original.aplicacion_id, original.localidad_id, original.movimiento_id, original.documento_de_costo_id,
          original.id, la_fecha, original.diferencia, 'desde_variacion', original.articulo_id)
  RETURNING id INTO el_devuelto;
  INSERT INTO cultivos.costos_del_ciclo
    (empresa_id, ciclo_id, localidad_id, fecha, fecha_del_hecho, rubro_id, origen, origen_id, monto, es_reversa, parcela_id)
  VALUES (la_empresa, la_aplicacion.ciclo_id, la_aplicacion.localidad_id, la_fecha, el_hecho, la_aplicacion.rubro_id,
          'recalculo_de_insumos', el_devuelto, original.diferencia, false, la_aplicacion.parcela_id);
  los_creados := ARRAY(SELECT x FROM cultivos.regularizar_divisiones(la_aplicacion.ciclo_id, el_hecho, la_fecha, original.id,
    NULL, ARRAY[la_aplicacion.rubro_id], ARRAY[round(original.diferencia * 100)::bigint]) AS x);
  RETURN QUERY
    SELECT el_devuelto, d.* FROM (SELECT 1) AS uno LEFT JOIN cultivos.detalle_de_ajustes(los_creados) d ON true;
END
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.devolver_recalculo_de_variacion(uuid, date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cultivos.devolver_recalculo_de_variacion(uuid, date) TO arrancar_app;
