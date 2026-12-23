-- CU-CT-c (`diseno-cultivos.md`, «CU-CT-c: diseño de datos», §5.1): los recálculos de un insumo aplicado se registran por
-- documento. El monto es siempre el objetivo menos lo ya registrado (D-1), así que da igual cuántas veces llegue el aviso.
-- Las funciones corren como el dueño (quien registra la compra puede no ver la localidad del ciclo), con `search_path`
-- vacío, y la empresa sale siempre de `app.empresa_id`.

-- Lo que falta registrar de un movimiento de salida: sin documento, su costo propio; con él, su parte del reparto de ese
-- flete, rebaja o ajuste de un cierre. No pide que la salida siga vigente: así el flete sale del ciclo al anularla. Interna.
CREATE FUNCTION cultivos.diferencia_por_registrar(movimiento uuid, documento_de_costo uuid)
RETURNS numeric
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  WITH empresa AS (SELECT nullif(current_setting('app.empresa_id', true), '')::uuid AS id)
  SELECT CASE WHEN documento_de_costo IS NULL THEN
      coalesce((SELECT -m.costo_total - r.costo
                  FROM cultivos.renglones_de_aplicacion r
                  JOIN inventarios.movimientos m ON m.id = r.movimiento_id AND m.empresa_id = r.empresa_id
                 WHERE r.movimiento_id = movimiento AND r.empresa_id = e.id AND m.vigente), 0)
    ELSE
      coalesce((SELECT sum(p.monto)
                  FROM inventarios.repartos_por_salida p
                  JOIN inventarios.documentos d ON d.id = p.documento_id AND d.empresa_id = p.empresa_id
                 WHERE p.documento_id = documento_de_costo AND p.movimiento_de_salida_id = movimiento
                   AND p.empresa_id = e.id AND d.estado = 'vigente'
                   AND d.clase IN ('costo_adicional', 'rebaja_de_costo')), 0)
      - coalesce((SELECT sum(x.diferencia)
                    FROM cultivos.recalculos_de_insumos x
                   WHERE x.movimiento_id = movimiento AND x.documento_de_costo_id = documento_de_costo
                     AND x.restituye_a_id IS NULL AND x.empresa_id = e.id), 0)
    END
    FROM empresa e
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.diferencia_por_registrar(uuid, uuid) FROM PUBLIC;--> statement-breakpoint

-- Qué falta registrar de unos movimientos y unos documentos de costo, sin montos: quien lo pide puede no ver costos.
CREATE FUNCTION cultivos.recalculos_por_registrar(movimientos uuid[], documentos uuid[])
RETURNS TABLE (
  movimiento_id uuid, articulo_id uuid, aplicacion_id uuid, ciclo_id uuid, localidad_id uuid, cultivo_id uuid,
  clase_de_ciclo text, documento_de_costo_id uuid, fecha date
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  WITH empresa AS (
    SELECT nullif(current_setting('app.empresa_id', true), '')::uuid AS id
  ), pares AS (
    SELECT u.id AS movimiento, NULL::uuid AS documento FROM unnest(movimientos) AS u(id)
    UNION
    SELECT p.movimiento_de_salida_id, p.documento_id
      FROM inventarios.repartos_por_salida p JOIN empresa e ON p.empresa_id = e.id
     WHERE p.documento_id = ANY (documentos) OR p.movimiento_de_salida_id = ANY (movimientos)
    UNION
    SELECT x.movimiento_id, x.documento_de_costo_id
      FROM cultivos.recalculos_de_insumos x JOIN empresa e ON x.empresa_id = e.id
     WHERE x.documento_de_costo_id IS NOT NULL
       AND (x.documento_de_costo_id = ANY (documentos) OR x.movimiento_id = ANY (movimientos))
  )
  SELECT r.movimiento_id, r.articulo_id, a.id, a.ciclo_id, a.localidad_id, c.cultivo_id, c.clase, s.documento,
         coalesce(d.fecha, m.fecha)
    FROM pares s
    CROSS JOIN empresa e
    JOIN cultivos.renglones_de_aplicacion r ON r.movimiento_id = s.movimiento AND r.empresa_id = e.id
    JOIN cultivos.aplicaciones a ON a.id = r.aplicacion_id AND a.empresa_id = e.id AND a.estado = 'vigente'
    JOIN cultivos.ciclos c ON c.id = a.ciclo_id AND c.empresa_id = e.id
    JOIN inventarios.movimientos m ON m.id = r.movimiento_id AND m.empresa_id = e.id
    LEFT JOIN inventarios.documentos d ON d.id = s.documento AND d.empresa_id = e.id
   WHERE cultivos.diferencia_por_registrar(r.movimiento_id, s.documento) <> 0
   ORDER BY a.id, r.movimiento_id, s.documento NULLS FIRST
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.recalculos_por_registrar(uuid[], uuid[]) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cultivos.recalculos_por_registrar(uuid[], uuid[]) TO arrancar_app;--> statement-breakpoint

-- Registra lo que falta de un movimiento (y documento): al costo del ciclo abierto o a variación, repartiendo lo que toca a
-- los ciclos que salieron de él. Bloquea la aplicación y luego el ciclo (el orden de anular) y calcula el monto con los
-- candados tomados. Solo el costo propio cambia el renglón y la aplicación. El monto va al evento, nunca a una respuesta.
-- La aplicación se bloquea `for no key update`: reabrir un ciclo apunta a ella con una llave foránea al devolver y, con
-- `for update`, se bloqueaban en cruz.
CREATE FUNCTION cultivos.registrar_recalculo_de_insumo(
  movimiento uuid, documento_de_costo uuid, evento uuid, fecha_del_recalculo date)
RETURNS TABLE (recalculo_id uuid, tratamiento text, diferencia numeric)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  la_empresa uuid := nullif(current_setting('app.empresa_id', true), '')::uuid;
  el_usuario uuid := nullif(current_setting('app.usuario_id', true), '')::uuid;
  la_aplicacion cultivos.aplicaciones%ROWTYPE;
  el_estado text;
  el_tratamiento text;
  el_recalculo uuid;
  el_costo uuid;
  el_hecho date;
  lo_que_falta numeric;
BEGIN
  SELECT a.* INTO la_aplicacion FROM cultivos.aplicaciones a
    JOIN cultivos.renglones_de_aplicacion r ON r.aplicacion_id = a.id AND r.empresa_id = a.empresa_id
   WHERE r.movimiento_id = movimiento AND a.empresa_id = la_empresa AND a.estado = 'vigente' FOR NO KEY UPDATE OF a;
  IF NOT FOUND THEN RETURN; END IF;
  SELECT c.estado INTO el_estado FROM cultivos.ciclos c
   WHERE c.id = la_aplicacion.ciclo_id AND c.empresa_id = la_empresa FOR UPDATE;
  lo_que_falta := cultivos.diferencia_por_registrar(movimiento, documento_de_costo);
  IF lo_que_falta = 0 THEN RETURN; END IF;
  el_tratamiento := CASE WHEN el_estado IN ('planificado', 'en_curso') THEN 'al_ciclo' ELSE 'a_variacion' END;
  el_hecho := LEAST(la_aplicacion.fecha, fecha_del_recalculo);
  INSERT INTO cultivos.recalculos_de_insumos
    (empresa_id, aplicacion_id, localidad_id, movimiento_id, evento_id, documento_de_costo_id, fecha, diferencia,
     tratamiento, articulo_id)
  SELECT la_empresa, la_aplicacion.id, la_aplicacion.localidad_id, movimiento, evento, documento_de_costo,
         fecha_del_recalculo, lo_que_falta, el_tratamiento, r.articulo_id
    FROM cultivos.renglones_de_aplicacion r
   WHERE r.movimiento_id = movimiento AND r.empresa_id = la_empresa
  RETURNING id INTO el_recalculo;
  IF el_tratamiento = 'al_ciclo' THEN
    INSERT INTO cultivos.costos_del_ciclo
      (empresa_id, ciclo_id, localidad_id, fecha, fecha_del_hecho, rubro_id, origen, origen_id, monto, es_reversa, parcela_id)
    VALUES (la_empresa, la_aplicacion.ciclo_id, la_aplicacion.localidad_id, fecha_del_recalculo, el_hecho,
            la_aplicacion.rubro_id, 'recalculo_de_insumos', el_recalculo, lo_que_falta, false, la_aplicacion.parcela_id)
    RETURNING id INTO el_costo;
    PERFORM cultivos.repartir_costo_tardio(el_costo);
  ELSE
    PERFORM cultivos.repartir_desde_variacion(la_aplicacion.ciclo_id, el_hecho, fecha_del_recalculo, el_recalculo,
      ARRAY[la_aplicacion.rubro_id], ARRAY[round(lo_que_falta * 100)::bigint], NULL);
  END IF;
  IF documento_de_costo IS NULL THEN
    UPDATE cultivos.renglones_de_aplicacion r
       SET costo = r.costo + lo_que_falta, actualizado_en = now(), actualizado_por = el_usuario
     WHERE r.movimiento_id = movimiento AND r.empresa_id = la_empresa;
    UPDATE cultivos.aplicaciones a
       SET costo_total = a.costo_total + lo_que_falta, actualizado_en = now(), actualizado_por = el_usuario
     WHERE a.id = la_aplicacion.id AND a.empresa_id = la_empresa;
  END IF;
  RETURN QUERY SELECT el_recalculo, el_tratamiento, lo_que_falta;
END
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.registrar_recalculo_de_insumo(uuid, uuid, uuid, date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cultivos.registrar_recalculo_de_insumo(uuid, uuid, uuid, date) TO arrancar_app;--> statement-breakpoint

-- Lo que varios recálculos movieron de la variación por ciclos nuevos de divisiones (a ella o desde ella).
CREATE FUNCTION cultivos.ajustes_de_recalculos(recalculos uuid[])
RETURNS TABLE (recalculo_id uuid, ajuste_id uuid, division_id uuid, ciclo_de_origen_id uuid, ciclo_nuevo_id uuid,
               localidad_id uuid, fecha date, monto numeric, tratamiento text, cultivo_de_origen_id uuid,
               clase_de_origen text, cultivo_nuevo_id uuid, clase_nueva text, destino_nuevo_id uuid)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT r.id, a.id, a.division_id, d.ciclo_de_origen_id, d.ciclo_nuevo_id, a.localidad_id, a.fecha, a.monto,
         a.tratamiento, o.cultivo_id, o.clase, n.cultivo_id, n.clase, n.destino_id
    FROM cultivos.recalculos_de_insumos r
    JOIN cultivos.ajustes_de_division a ON a.empresa_id = r.empresa_id AND (a.recalculo_id = r.id OR a.fila_causante_id IN (
           SELECT c.id FROM cultivos.costos_del_ciclo c
            WHERE c.origen = 'recalculo_de_insumos' AND c.origen_id = r.id AND c.empresa_id = r.empresa_id))
    JOIN cultivos.divisiones_de_ciclo d ON d.id = a.division_id AND d.empresa_id = a.empresa_id
    JOIN cultivos.ciclos o ON o.id = d.ciclo_de_origen_id AND o.empresa_id = d.empresa_id
    JOIN cultivos.ciclos n ON n.id = d.ciclo_nuevo_id AND n.empresa_id = d.empresa_id
   WHERE r.id = ANY (recalculos) AND r.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND a.tratamiento IN ('a_variacion', 'desde_variacion')
   ORDER BY r.id, a.fecha, a.id
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.ajustes_de_recalculos(uuid[]) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cultivos.ajustes_de_recalculos(uuid[]) TO arrancar_app;--> statement-breakpoint

DROP FUNCTION cultivos.ajustes_a_variacion_del_recalculo(uuid, uuid);--> statement-breakpoint
DROP FUNCTION cultivos.registrar_recalculo_de_insumo(uuid, uuid, uuid, date, numeric);--> statement-breakpoint
DROP FUNCTION cultivos.aplicaciones_de_movimientos(uuid[]);
