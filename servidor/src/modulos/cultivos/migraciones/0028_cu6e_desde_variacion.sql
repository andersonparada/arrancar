-- CU-6e (CU-6e-P3, respuesta del 2026-12-14): con el origen cerrado y el ciclo nuevo abierto, el ciclo nuevo recibe su parte de
-- un recálculo de insumos (tratamiento `desde_variacion`: una fila `+monto` en su auxiliar, que sale de la variación de
-- producción). El ajuste ya no siempre nace de una fila del auxiliar del origen: `fila_causante_id` queda nulo y `recalculo_id`
-- dice qué recálculo lo causó (uno u otro, nunca los dos). Lo que sigue son las funciones del reparto con ese caso.
ALTER TABLE "cultivos"."ajustes_de_division" DROP CONSTRAINT "ajustes_de_division_tratamiento_valido";--> statement-breakpoint
ALTER TABLE "cultivos"."ajustes_de_division" ALTER COLUMN "fila_causante_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "cultivos"."ajustes_de_division" ADD COLUMN "recalculo_id" uuid;--> statement-breakpoint
ALTER TABLE "cultivos"."recalculos_de_insumos" ADD CONSTRAINT "recalculos_de_insumos_id_empresa_localidad_unico" UNIQUE("id","empresa_id","localidad_id");--> statement-breakpoint
ALTER TABLE "cultivos"."ajustes_de_division" ADD CONSTRAINT "ajustes_de_division_recalculo_fk" FOREIGN KEY ("recalculo_id","empresa_id","localidad_id") REFERENCES "cultivos"."recalculos_de_insumos"("id","empresa_id","localidad_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ajustes_de_division_recalculo_idx" ON "cultivos"."ajustes_de_division" USING btree ("recalculo_id") WHERE "cultivos"."ajustes_de_division"."recalculo_id" is not null;--> statement-breakpoint
ALTER TABLE "cultivos"."ajustes_de_division" ADD CONSTRAINT "ajustes_de_division_recalculo_unico" UNIQUE("division_id","recalculo_id");--> statement-breakpoint
ALTER TABLE "cultivos"."ajustes_de_division" ADD CONSTRAINT "ajustes_de_division_un_solo_causante" CHECK (("cultivos"."ajustes_de_division"."fila_causante_id" is null) <> ("cultivos"."ajustes_de_division"."recalculo_id" is null));--> statement-breakpoint
ALTER TABLE "cultivos"."ajustes_de_division" ADD CONSTRAINT "ajustes_de_division_tratamiento_valido" CHECK ("cultivos"."ajustes_de_division"."tratamiento" in ('al_ciclo', 'a_variacion', 'desde_variacion'));

-- Lo que `desde_variacion` le dio al ciclo nuevo no viene del auxiliar del origen (cerrado): no cuenta como ya trasladado.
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
       WHERE a.division_id = la_division.id AND a.tratamiento <> 'desde_variacion'
    ) x GROUP BY x.rubro_id
  ), diferencia AS (
    SELECT coalesce(o.rubro_id, t.rubro_id) AS rubro_id, coalesce(o.centavos, 0) - coalesce(t.centavos, 0) AS centavos
      FROM objetivo o FULL JOIN trasladado t ON t.rubro_id = o.rubro_id
  )
  SELECT array_agg(d.rubro_id ORDER BY d.rubro_id), array_agg(d.centavos ORDER BY d.rubro_id)
    FROM diferencia d WHERE d.centavos <> 0
$$;--> statement-breakpoint

-- La versión de CU-6e-1 (5 parámetros) se cambia por una con el recálculo que causó el ajuste (uno u otro: la fila del auxiliar o el recálculo).
DROP FUNCTION cultivos.repartir_en_divisiones(uuid, date, date, uuid, uuid);--> statement-breakpoint
-- Reparte entre las divisiones de un ciclo (y, en cadena, las de sus ciclos nuevos) un hecho con fecha anterior a ellas.
-- Interna: sin `execute` para nadie más que el dueño, que la llama desde `repartir_costo_tardio`.
CREATE FUNCTION cultivos.repartir_en_divisiones(ciclo uuid, hecho date, fecha_causante date, raiz uuid, recalculo uuid, anterior uuid)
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
    END IF;
  END LOOP;
END
$$;--> statement-breakpoint
--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.repartir_en_divisiones(uuid, date, date, uuid, uuid, uuid) FROM PUBLIC;--> statement-breakpoint

-- Punto de entrada: reparte un cargo del auxiliar que llegó tarde (anulación, recálculo o fecha anterior a la división).
-- Bloquea el ciclo con `for share`: cierra la carrera con `DividirCiclo`, que lo bloquea `for update` (o esta transacción
-- espera y ve la división, o la división espera y su foto del costo ya incluye la fila).
CREATE OR REPLACE FUNCTION cultivos.repartir_costo_tardio(fila uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  la_empresa uuid := nullif(current_setting('app.empresa_id', true), '')::uuid;
  la_fila cultivos.costos_del_ciclo%ROWTYPE;
BEGIN
  SELECT c.* INTO la_fila FROM cultivos.costos_del_ciclo c WHERE c.id = fila AND c.empresa_id = la_empresa;
  IF NOT FOUND OR la_fila.rubro_id IS NULL OR la_fila.origen = 'traslado_entre_ciclos'
     OR la_fila.origen NOT IN ('saldo_inicial', 'jornales', 'insumos', 'asignacion', 'reparto', 'depreciacion', 'renta_en_especie', 'recalculo_de_insumos', 'traslado_entre_ciclos') THEN RETURN; END IF;
  PERFORM 1 FROM cultivos.ciclos c WHERE c.id = la_fila.ciclo_id AND c.empresa_id = la_empresa FOR SHARE;
  PERFORM cultivos.repartir_en_divisiones(la_fila.ciclo_id, la_fila.fecha_del_hecho, la_fila.fecha, la_fila.id, NULL, NULL);
END
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.repartir_costo_tardio(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cultivos.repartir_costo_tardio(uuid) TO arrancar_app;--> statement-breakpoint

-- CU-6e-P3: el recálculo de una aplicación cuyo ciclo ya cerró (el origen). Todo el costo va a variación en el origen, como hasta
-- hoy (`insumos_recalculados` con `a_variacion`), pero cada ciclo nuevo abierto de una división `repartir` con fecha igual o
-- posterior al hecho recibe su parte (`desde_variacion`): una fila `+monto` en su auxiliar, el rubro de la aplicación y la
-- fecha mayor entre la del recálculo y la de la división. El monto es el redondeo de lo que le queda al origen por el área
-- trasladada entre el área del origen en esa división. Si el ciclo nuevo también se dividió, sigue la cadena con las reglas
-- normales (`repartir_en_divisiones`). Con los dos ciclos cerrados no hay ajuste: todo queda en variación.
CREATE FUNCTION cultivos.repartir_recalculo_con_origen_cerrado(ciclo uuid, hecho date, fecha_del_recalculo date, recalculo uuid, rubro uuid, centavos bigint)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  la_empresa uuid := nullif(current_setting('app.empresa_id', true), '')::uuid;
  la_division cultivos.divisiones_de_ciclo%ROWTYPE;
  el_estado text;
  lo_que_queda bigint := centavos;
  la_parte bigint;
  la_fecha date;
  el_ajuste uuid;
  el_renglon uuid;
BEGIN
  FOR la_division IN
    SELECT d.* FROM cultivos.divisiones_de_ciclo d
     WHERE d.ciclo_de_origen_id = ciclo AND d.empresa_id = la_empresa AND d.estado = 'vigente'
       AND d.politica_de_costo_tardio = 'repartir' AND d.fecha >= hecho
     ORDER BY d.fecha, d.creado_en, d.id FOR UPDATE
  LOOP
    la_parte := round(lo_que_queda * la_division.area_trasladada_m_2 / la_division.area_del_origen_m_2);
    lo_que_queda := lo_que_queda - la_parte;
    SELECT c.estado INTO el_estado FROM cultivos.ciclos c WHERE c.id = la_division.ciclo_nuevo_id AND c.empresa_id = la_empresa;
    IF la_parte = 0 OR el_estado NOT IN ('planificado', 'en_curso') THEN CONTINUE; END IF;
    la_fecha := greatest(fecha_del_recalculo, la_division.fecha);
    INSERT INTO cultivos.ajustes_de_division
      (empresa_id, localidad_id, division_id, recalculo_id, fecha, fecha_del_hecho, tratamiento, monto)
    VALUES (la_empresa, la_division.localidad_id, la_division.id, recalculo, la_fecha, hecho, 'desde_variacion', la_parte::numeric / 100)
    RETURNING id INTO el_ajuste;
    INSERT INTO cultivos.renglones_de_ajuste_de_division (empresa_id, localidad_id, ajuste_id, rubro_id, monto)
    VALUES (la_empresa, la_division.localidad_id, el_ajuste, rubro, la_parte::numeric / 100)
    RETURNING id INTO el_renglon;
    INSERT INTO cultivos.costos_del_ciclo
      (empresa_id, ciclo_id, localidad_id, fecha, fecha_del_hecho, rubro_id, origen, origen_id, monto, es_reversa)
    VALUES (la_empresa, la_division.ciclo_nuevo_id, la_division.localidad_id, la_fecha, hecho, rubro,
            'traslado_entre_ciclos', el_renglon, la_parte::numeric / 100, false);
    PERFORM cultivos.repartir_en_divisiones(la_division.ciclo_nuevo_id, hecho, la_fecha, NULL, recalculo, el_ajuste);
  END LOOP;
END
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.repartir_recalculo_con_origen_cerrado(uuid, date, date, uuid, uuid, bigint) FROM PUBLIC;--> statement-breakpoint

-- Los ajustes de un recálculo que cambiaron la variación de producción agrícola: `a_variacion` (el ciclo nuevo ya estaba
-- cerrado) y `desde_variacion` (el ciclo nuevo recibió su parte con el origen cerrado). Con el ciclo que cede y el que recibe, con
-- su cultivo y clase, porque en una cadena X -> Y -> Z el que cede puede no ser el de la aplicación. Solo los usa
-- `AtenderRecalculoDeInsumos` para anunciarlos a Contabilidad; los montos no salen a ninguna respuesta http.
DROP FUNCTION cultivos.ajustes_a_variacion_del_recalculo(uuid, uuid);--> statement-breakpoint
CREATE FUNCTION cultivos.ajustes_a_variacion_del_recalculo(movimiento uuid, evento uuid)
RETURNS TABLE (ajuste_id uuid, division_id uuid, ciclo_de_origen_id uuid, ciclo_nuevo_id uuid, localidad_id uuid, fecha date, monto numeric,
               tratamiento text, cultivo_de_origen_id uuid, clase_de_origen text, cultivo_nuevo_id uuid, clase_nueva text, destino_nuevo_id uuid)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT a.id, a.division_id, d.ciclo_de_origen_id, d.ciclo_nuevo_id, a.localidad_id, a.fecha, a.monto,
         a.tratamiento, o.cultivo_id, o.clase, n.cultivo_id, n.clase, n.destino_id
    FROM cultivos.recalculos_de_insumos r
    JOIN cultivos.ajustes_de_division a ON a.empresa_id = r.empresa_id AND (a.recalculo_id = r.id OR a.fila_causante_id IN (
           SELECT c.id FROM cultivos.costos_del_ciclo c
            WHERE c.origen = 'recalculo_de_insumos' AND c.origen_id = r.id AND c.empresa_id = r.empresa_id))
    JOIN cultivos.divisiones_de_ciclo d ON d.id = a.division_id AND d.empresa_id = a.empresa_id
    JOIN cultivos.ciclos o ON o.id = d.ciclo_de_origen_id AND o.empresa_id = d.empresa_id
    JOIN cultivos.ciclos n ON n.id = d.ciclo_nuevo_id AND n.empresa_id = d.empresa_id
   WHERE r.movimiento_id = movimiento AND r.evento_id = evento AND r.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND a.tratamiento IN ('a_variacion', 'desde_variacion')
   ORDER BY a.fecha, a.id
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.ajustes_a_variacion_del_recalculo(uuid, uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cultivos.ajustes_a_variacion_del_recalculo(uuid, uuid) TO arrancar_app;--> statement-breakpoint

-- Registra la diferencia (desde CU-6e, también reparte la parte del costo que le toca a un ciclo dividido, con el origen abierto o cerrado) que Inventarios recalculó para un insumo aplicado. Inserta solo la fila de
-- `recalculos_de_insumos`, la del auxiliar (si el ciclo está abierto) y cambia el costo del renglón y de la aplicación;
-- nada más. Bloquea primero la aplicación y luego el ciclo (el mismo orden de anular). Idempotente por (movimiento, evento). Devuelve: al_ciclo, a_variacion, repetido o no_encontrado.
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
    PERFORM cultivos.repartir_recalculo_con_origen_cerrado(la_aplicacion.ciclo_id, LEAST(la_aplicacion.fecha, fecha_del_recalculo),
      fecha_del_recalculo, el_recalculo, la_aplicacion.rubro_id, round(diferencia_del_costo * 100)::bigint);
  END IF;
  UPDATE cultivos.renglones_de_aplicacion r SET costo = r.costo + diferencia_del_costo, actualizado_en = now(), actualizado_por = nullif(current_setting('app.usuario_id', true), '')::uuid
   WHERE r.aplicacion_id = aplicacion AND r.movimiento_id = movimiento AND r.empresa_id = la_empresa;
  UPDATE cultivos.aplicaciones a SET costo_total = a.costo_total + diferencia_del_costo, actualizado_en = now(), actualizado_por = nullif(current_setting('app.usuario_id', true), '')::uuid
   WHERE a.id = aplicacion AND a.empresa_id = la_empresa;
  RETURN el_tratamiento;
END
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.registrar_recalculo_de_insumo(uuid, uuid, uuid, date, numeric) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cultivos.registrar_recalculo_de_insumo(uuid, uuid, uuid, date, numeric) TO arrancar_app;
