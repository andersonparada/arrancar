-- CU-CT-c (revisión, respuesta del 2026-12-23): `registrar_recalculo_de_insumo` bloquea la aplicación `for no key update`.
-- Con `for update`, reabrir un ciclo (que tiene el ciclo y, al devolver, apunta a la aplicación con una llave foránea) y
-- recalcular a la vez podían bloquearse en cruz. El resto es igual que en la 0064; los permisos se conservan.
CREATE OR REPLACE FUNCTION cultivos.registrar_recalculo_de_insumo(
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
$$;
